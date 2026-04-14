import React, { useState, useEffect, useCallback } from 'react';
import { Virtuoso } from 'react-virtuoso';
import WordCard from '../components/WordCard';
import { supabase } from '../services/supabase';
import { VocabStore } from '../services/storage';

export default function Dictionary() {
  const [searchInput, setSearchInput] = useState('');
  const [results, setResults] = useState([]); // 存储搜索结果流
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true); // 无限滚动控制
  const [rootsList, setRootsList] = useState([]); // 左侧词根列表
  const [expandedWord, setExpandedWord] = useState(null); // 当前展开的单词详情
  const [searchHistory, setSearchHistory] = useState([]); // 搜索历史
  const [showHistory, setShowHistory] = useState(false); // 显示搜索历史
  const [books, setBooks] = useState([]); // 生词本列表
  const [showBookSelectModal, setShowBookSelectModal] = useState(false); // 是否显示生词本选择弹窗
  const [wordToAdd, setWordToAdd] = useState(null); // 要添加的单词
  const [showRootSelectModal, setShowRootSelectModal] = useState(false); // 是否显示词根选择弹窗
  const [rootOptions, setRootOptions] = useState([]); // 词根选项列表


  // 1. 初始化加载左侧词根索引
  useEffect(() => {
    const fetchRoots = async () => {
      const { data } = await supabase
        .from('roots')
        .select('*')
        .order('root', { ascending: true });
      if (data) setRootsList(data);
    };
    fetchRoots();
    
    // 初始化默认生词本并加载生词本列表
    VocabStore.initializeDefaultBooks();
    const booksList = VocabStore.getBooks();
    setBooks(booksList);
  }, []);

  // 2. 搜索主逻辑：点击搜索按钮或回车时触发
  const handleSearch = async (query) => {
    if (!query) return;
    const q = query.trim().toLowerCase();
    
    setLoading(true);
    setResults([]); // 重置列表
    setHasMore(true);
    setExpandedWord(null);
    setSearchInput(q);

    // 添加到搜索历史
    setSearchHistory(prev => {
      const newHistory = [q, ...prev.filter(item => item !== q)].slice(0, 10);
      localStorage.setItem('wordmaster_search_history', JSON.stringify(newHistory));
      return newHistory;
    });

    // 立即执行第一次分页加载
    await loadMore(0, q);
    setLoading(false);
  };

  // 加载搜索历史
  useEffect(() => {
    const savedHistory = localStorage.getItem('wordmaster_search_history');
    if (savedHistory) {
      setSearchHistory(JSON.parse(savedHistory));
    }
  }, []);

  // 3. 分页加载函数 (由 Virtuoso 滚动到底部时自动触发)
  const loadMore = async (startIndex, queryOverride) => {
    const q = queryOverride || searchInput;
    if (!q) return;

    const PAGE_SIZE = 20;
    const from = startIndex;
    const to = from + PAGE_SIZE - 1;

    try {
      let query = supabase
        .from('ecdict')
        .select('*');

      // 1. 搜索精确匹配
      let exactQuery = supabase
        .from('ecdict')
        .select('*')
        .eq('word', q);
      
      // 2. 搜索包含匹配（用于模糊搜索）
      let containsQuery = supabase
        .from('ecdict')
        .select('*')
        .ilike('word', `%${q}%`)
        .neq('word', q); // 排除精确匹配的结果
      
      // 执行查询
      const { data: exactData, error: exactError } = await exactQuery;
      const { data: containsData, error: containsError } = await containsQuery;
      
      if (exactError || containsError) {
        throw new Error('搜索失败');
      }
      
      // 处理包含匹配的结果，按照匹配类型排序
      const processedContainsData = (containsData || []).map(item => {
        const word = item.word.toLowerCase();
        const query = q.toLowerCase();
        
        // 计算匹配分数
        let score = 0;
        
        // 检查是否是前缀匹配
        if (word.startsWith(query)) {
          score += 3;
        }
        
        // 检查是否是后缀匹配
        if (word.endsWith(query)) {
          score += 2;
        }
        
        // 检查是否包含词根词缀
        const matchedRoots = rootsList.filter(r => {
          const root = r.root.replace(/\(|/g, '').toLowerCase();
          return query.includes(root) || root.includes(query);
        });
        
        if (matchedRoots.length > 0) {
          score += 4; // 词根词缀匹配优先级较高
        }
        
        // 检查匹配位置（越靠前分数越高）
        const matchIndex = word.indexOf(query);
        if (matchIndex !== -1) {
          score += (10 - matchIndex) / 10; // 位置越靠前分数越高
        }
        
        return { ...item, matchScore: score };
      }).sort((a, b) => b.matchScore - a.matchScore); // 按分数降序排序
      
      // 合并结果：精确匹配在前，然后是排序后的包含匹配
      const combinedData = [...(exactData || []), ...processedContainsData];

      if (combinedData) {
        if (combinedData.length < PAGE_SIZE) setHasMore(false);

        // 核心逻辑：在本地对搜出的单词进行词根网状关联匹配
        const processedData = combinedData.map(item => {
          const word = item.word.toLowerCase();
          
          // 改进的词根词缀匹配逻辑
          const matched = rootsList.filter(r => {
            const root = r.root.replace(/\(|/g, '').toLowerCase();
            // 检查单词是否包含词根，并且考虑词缀的位置
            // 优先匹配词根在单词开头或结尾的情况
            if (word.startsWith(root) || word.endsWith(root)) {
              return true;
            }
            // 检查词根是否在单词中间
            const index = word.indexOf(root);
            if (index > 0) {
              // 检查词根前后是否有有效的词缀
              const prefix = word.substring(0, index);
              const suffix = word.substring(index + root.length);
              // 如果前缀或后缀是常见的词缀，则认为是有效匹配
              const commonPrefixes = ['dis', 'un', 're', 'pre', 'mis', 'in', 'im', 'il', 'ir', 'non', 'over', 'under'];
              const commonSuffixes = ['able', 'ible', 'ful', 'less', 'ness', 'ment', 'tion', 'sion', 'ation', 'ing', 'ed', 'en', 'ize', 'ise', 'fy', 'er', 'or', 'ist', 'ism', 'ity', 'ance', 'ence', 'ant', 'ent', 'ive', 'al', 'ial', 'ic', 'ical', 'ous', 'eous', 'ious', 'ward', 'wise', 'ly', 'ward', 'ways', 'ship', 'hood', 'dom', 'cracy', 'graphy', 'logy', 'scope', 'phone', 'meter', 'gram', 'nomy'];
              
              return commonPrefixes.includes(prefix) || commonSuffixes.includes(suffix);
            }
            return false;
          });
          
          // 按匹配长度排序，优先显示更长的匹配（避免短词根匹配）
          matched.sort((a, b) => {
            const lenA = a.root.replace(/\(|/g, '').length;
            const lenB = b.root.replace(/\(|/g, '').length;
            return lenB - lenA;
          });
          
          let rootInfo = null;
          if (matched.length > 0) {
            rootInfo = {
              root: matched.map(r => r.root).join(' / '),
              meaning: matched.map(r => r.meaning).join(' ; '),
              words: [...new Set(matched.flatMap(r => r.family.split(',')))]
            };
          }

          return { 
            ...item, 
            translation: item.translation?.replace(/\n/g, ' '), 
            rootInfo 
          };
        });

        setResults(prev => [...prev, ...processedData]);
      }
    } catch (err) {
      console.error("加载更多数据失败:", err);
    }
  };

  // 4. 渲染每一行条目 (Virtuoso 渲染器)
  const RowContent = (index, wordObj) => {
    const isExpanded = expandedWord === wordObj.word;

    return (
      <div className="px-4 pb-4 md:px-10">
        {isExpanded ? (
          // 详情模式：展示完整 WordCard
          <div className="relative animate-in fade-in zoom-in-95 duration-300">
            <button 
              onClick={(e) => { e.stopPropagation(); setExpandedWord(null); }}
              className="absolute -top-3 -right-3 z-30 w-10 h-10 bg-gray-900 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-transform"
            >
              ✕
            </button>
            <WordCard 
          wordData={wordObj} 
          onSave={() => {
            setWordToAdd(wordObj);
            setShowBookSelectModal(true);
          }} 
          onRelatedClick={(relatedWord) => handleSearch(relatedWord)} 
        />
          </div>
        ) : (
          // 列表模式：展示精简条目
          <div 
            onClick={() => setExpandedWord(wordObj.word)}
            className="bg-white p-6 rounded-[1.5rem] border border-gray-100 shadow-sm hover:shadow-md hover:border-blue-400 cursor-pointer transition-all flex justify-between items-center group"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-2xl font-black text-gray-800 group-hover:text-blue-600 transition-colors">
                  {wordObj.word}
                </span>
                <span className="text-blue-400 font-mono text-sm">{wordObj.phonetic}</span>
                {/* 考纲标签简易显示 */}
                {wordObj.tag && (
                   <span className="px-1.5 py-0.5 bg-blue-50 text-blue-400 text-[10px] font-black uppercase rounded">
                     {wordObj.tag.split(' ')[0]}
                   </span>
                )}
              </div>
              <div className="text-gray-400 text-sm truncate pr-10">
                {wordObj.translation}
              </div>
            </div>
            <div className="flex items-center gap-2 text-blue-500 font-bold text-sm opacity-0 group-hover:opacity-100 transition-all -translate-x-4 group-hover:translate-x-0">
              LEARN MORE <span>→</span>
            </div>
          </div>
      )}
      
    </div>
  );
};

  return (
    <div className="flex h-full bg-[#fcfcfc] overflow-hidden">
      {/* 右侧主内容流 */}
      <main className="flex-1 flex flex-col min-w-0 h-full">
        
        {/* 固定顶部的搜索区域 */}
        <div className="p-6 md:p-10 pb-6 bg-[#fcfcfc]/80 backdrop-blur-xl sticky top-0 z-20">
          <div className="max-w-4xl mx-auto">
            {/* 搜索输入框和选项 */}
            <div className="relative">
              <div className="flex gap-3">
                <div className="relative flex-1 group">
                  <input 
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch(searchInput)}
                    onFocus={() => setShowHistory(true)}
                    onBlur={() => setTimeout(() => setShowHistory(false), 200)}
                    className="w-full h-16 pl-14 pr-6 rounded-[1.25rem] bg-white shadow-xl shadow-blue-900/5 border-0 ring-1 ring-gray-100 focus:ring-4 focus:ring-blue-500/10 transition-all outline-none text-xl font-medium"
                    placeholder="搜索单词或词根..."
                  />
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-2xl grayscale group-focus-within:grayscale-0 transition-all">🔍</span>
                  
                  {/* 搜索历史 */}
                  {showHistory && searchHistory.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-xl z-50 border border-gray-100">
                      <div className="p-3 border-b border-gray-100">
                        <span className="text-xs font-bold text-gray-400 uppercase">搜索历史</span>
                      </div>
                      <div>
                        {searchHistory.map((item, index) => (
                          <button
                            key={index}
                            onClick={() => {
                              setSearchInput(item);
                              handleSearch(item);
                              setShowHistory(false);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex items-center gap-3"
                          >
                            <span className="text-gray-400">🕒</span>
                            <span>{item}</span>
                          </button>
                        ))}
                      </div>
                      <div className="p-3 border-t border-gray-100">
                        <button
                          onClick={() => {
                            setSearchHistory([]);
                            localStorage.removeItem('wordmaster_search_history');
                          }}
                          className="text-xs text-gray-400 hover:text-red-500"
                        >
                          清空历史
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <button 
                  onClick={() => handleSearch(searchInput)}
                  disabled={loading}
                  className="px-10 bg-blue-600 text-white font-black rounded-[1.25rem] shadow-xl shadow-blue-600/20 hover:bg-blue-700 active:scale-95 transition-all disabled:bg-gray-200"
                >
                  {loading && results.length === 0 ? '加载中' : '搜索'}
                </button>
              </div>
            </div>
            
            {/* 词根词缀分类 - 只在搜索前显示 */}
            {results.length === 0 && !loading && rootsList.length > 0 && (
              <div className="mt-6 bg-white rounded-xl p-6 shadow-lg border border-gray-100">
                <h3 className="text-sm font-bold text-gray-400 uppercase mb-4">词根词缀分类</h3>
                <div className="flex flex-wrap gap-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                  {rootsList.map((r, i) => (
                    <button 
                      key={i} 
                      onClick={() => {
                        // 分割词根列表
                        const roots = r.root.split(',').map(root => root.trim()).filter(Boolean);
                        
                        if (roots.length === 1) {
                          // 只有一个词根，直接搜索
                          const cleanTerm = roots[0].replace(/^-+|-+$/g, '');
                          handleSearch(cleanTerm);
                        } else {
                          // 多个词根，弹出选择弹窗
                          setRootOptions(roots.map(root => ({
                            original: root,
                            cleaned: root.replace(/^-+|-+$/g, '')
                          })));
                          setShowRootSelectModal(true);
                        }
                      }} 
                      className="px-4 py-2 bg-gray-50 hover:bg-blue-50 text-gray-700 hover:text-blue-600 rounded-lg text-sm font-medium transition-all border border-gray-100 hover:border-blue-200"
                    >
                      {r.root}
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            {results.length > 0 && !loading && (
              <p className="mt-4 text-[10px] text-gray-400 font-bold uppercase tracking-widest px-2">
                找到了相关的词汇 / Showing results for: "{searchInput}"
              </p>
            )}
          </div>
        </div>

        {/* 无限滚动单词列表 */}
        <div className="flex-1 min-h-0">
          {results.length > 0 ? (
            <Virtuoso
              style={{ height: '100%' }}
              data={results}
              endReached={() => hasMore && loadMore(results.length)}
              itemContent={RowContent}
              components={{ 
                Header: () => <div className="h-4" />,
                Footer: () => loading ? <div className="p-10 text-center text-gray-400 animate-pulse font-bold tracking-widest text-xs">LOADING MORE...</div> : <div className="h-20" />
              }}
            />
          ) : (
            !loading && (
              <div className="flex flex-col items-center justify-center h-full opacity-30 select-none">
                <div className="text-[120px] mb-6">🌐</div>
                <p className="text-2xl font-black italic tracking-[0.3em] text-gray-400 uppercase">Start Etymology Journey</p>
              </div>
            )
          )}
        </div>
      </main>
      
      {/* 生词本选择弹窗 */}
      {showBookSelectModal && wordToAdd && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold mb-6">选择生词本</h3>
            <p className="text-gray-500 mb-6">将 "{wordToAdd.word}" 添加到：</p>
            <div className="space-y-3">
              {books.map(book => (
                <button
                  key={book.id}
                  onClick={() => {
                    const success = VocabStore.add(wordToAdd, [book.id]);
                    if (success) {
                      alert(`✅ 已添加 "${wordToAdd.word}" 到 ${book.name}`);
                    } else {
                      alert(`💡 "${wordToAdd.word}" 已经在 ${book.name} 里了`);
                    }
                    setShowBookSelectModal(false);
                    setWordToAdd(null);
                  }}
                  className="w-full px-6 py-3 bg-gray-50 hover:bg-gray-100 rounded-xl text-left flex justify-between items-center transition-colors"
                >
                  <span>{book.name} {book.isDefault ? '(默认)' : ''}</span>
                  <span className="text-gray-400">+</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setShowBookSelectModal(false);
                setWordToAdd(null);
              }}
              className="mt-6 w-full py-3 text-gray-500 hover:text-gray-700 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      )}
      
      {/* 词根选择弹窗 */}
      {showRootSelectModal && rootOptions.length > 0 && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold mb-6">选择词根</h3>
            <p className="text-gray-500 mb-6">请选择要搜索的词根：</p>
            <div className="space-y-3">
              {rootOptions.map((option, index) => (
                <button
                  key={index}
                  onClick={() => {
                    handleSearch(option.cleaned);
                    setShowRootSelectModal(false);
                    setRootOptions([]);
                  }}
                  className="w-full px-6 py-3 bg-gray-50 hover:bg-gray-100 rounded-xl text-left flex justify-between items-center transition-colors"
                >
                  <span>{option.original} <span className="text-gray-400">(搜索: {option.cleaned})</span></span>
                  <span className="text-gray-400">→</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setShowRootSelectModal(false);
                setRootOptions([]);
              }}
              className="mt-6 w-full py-3 text-gray-500 hover:text-gray-700 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}