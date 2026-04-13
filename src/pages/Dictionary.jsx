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
  const [searchType, setSearchType] = useState('prefix'); // 搜索类型: prefix, contains, exact
  const [sortOption, setSortOption] = useState('word'); // 排序选项: word, frequency, length
  const [partOfSpeech, setPartOfSpeech] = useState('all'); // 词性筛选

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

      // 根据搜索类型构建查询
      switch (searchType) {
        case 'prefix':
          query = query.ilike('word', `${q}%`);
          break;
        case 'contains':
          query = query.ilike('word', `%${q}%`);
          break;
        case 'exact':
          query = query.eq('word', q);
          break;
      }

      // 词性筛选
      if (partOfSpeech !== 'all') {
        query = query.ilike('pos', `%${partOfSpeech}%`);
      }

      // 排序选项
      switch (sortOption) {
        case 'word':
          query = query.order('word', { ascending: true });
          break;
        case 'frequency':
          query = query.order('frq', { ascending: false });
          break;
        case 'length':
          query = query.order('length', { ascending: true });
          break;
      }

      const { data, error } = await query.range(from, to);

      if (error) throw error;

      if (data) {
        if (data.length < PAGE_SIZE) setHasMore(false);

        // 核心逻辑：在本地对搜出的单词进行词根网状关联匹配
        const processedData = data.map(item => {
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
                const success = VocabStore.add(wordObj);
                if (success) {
                  alert(`✅ 已添加 "${wordObj.word}" 到生词本`);
                } else {
                  alert(`💡 "${wordObj.word}" 已经在生词本里了`);
                }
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
      
      {/* 左侧词根词缀索引栏 */}
      <aside className="hidden lg:flex flex-col w-72 border-r border-gray-100 bg-white">
        <div className="p-8 border-b border-gray-100">
          <h2 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em]">Etymology Index</h2>
          <p className="text-gray-900 font-bold mt-1">词根词缀分类</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar">
          {rootsList.map((r, i) => (
            <button 
              key={i} 
              onClick={() => handleSearch(r.root)} 
              className="w-full text-left px-5 py-3.5 rounded-2xl hover:bg-blue-50 transition-all mb-1 group flex flex-col"
            >
              <div className="font-black text-blue-600 group-hover:scale-105 transition-transform origin-left">{r.root}</div>
              <div className="text-[11px] text-gray-400 mt-0.5 truncate">{r.meaning}</div>
            </button>
          ))}
        </div>
      </aside>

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
            
            {/* 搜索选项 */}
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-gray-400">搜索类型:</span>
                <select 
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value)}
                  className="px-3 py-1 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="prefix">前缀匹配</option>
                  <option value="contains">包含匹配</option>
                  <option value="exact">精确匹配</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-400">排序:</span>
                <select 
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  className="px-3 py-1 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="word">按字母</option>
                  <option value="frequency">按频率</option>
                  <option value="length">按长度</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-400">词性:</span>
                <select 
                  value={partOfSpeech}
                  onChange={(e) => setPartOfSpeech(e.target.value)}
                  className="px-3 py-1 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">全部</option>
                  <option value="n">名词</option>
                  <option value="v">动词</option>
                  <option value="adj">形容词</option>
                  <option value="adv">副词</option>
                </select>
              </div>
            </div>
            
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
    </div>
  );
}