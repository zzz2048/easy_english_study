import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { VocabStore } from '../services/storage';
import { loadVocab } from '../services/localData';

export default function VocabBook() {
  const [vocab, setVocab] = useState([]);
  const [isReviewing, setIsReviewing] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testMode, setTestMode] = useState('multiple');
  const [testWords, setTestWords] = useState([]);
  const [currentTestIndex, setCurrentTestIndex] = useState(0);
  const [testScore, setTestScore] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [testResults, setTestResults] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [testFeedback, setTestFeedback] = useState({ status: 'idle', submittedAnswer: '' });

  const [stats, setStats] = useState({});
  const [books, setBooks] = useState([]);
  const [currentBook, setCurrentBook] = useState(null);
  const [newBookName, setNewBookName] = useState('');
  const [showNewBookForm, setShowNewBookForm] = useState(false);
  const [syncStatus, setSyncStatus] = useState({ active: false, progress: '' });

  const speak = useCallback((text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const msg = new SpeechSynthesisUtterance(text);
      msg.lang = 'en-US';
      window.speechSynthesis.speak(msg);
    }
  }, []);

  const todayWords = useMemo(() => vocab.filter(v => new Date(v.nextReview) <= new Date()), [vocab]);

  // Fisher-Yates 无偏洗牌
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const autoInitData = async () => {
    if (VocabStore.isSyncCompleted()) return;
    setSyncStatus({ active: true, progress: '正在加载本地词库...' });
    try {
      const vocab = await loadVocab();
      // bulkImportByPriority 会按 tag 自动分拣到 cet4 / cet6 / kaoyan 三个本里
      // 一次性导入即可，本地数据已是过滤后的子集，量级 ~1.1 万
      setSyncStatus(s => ({ ...s, progress: `正在分拣 ${vocab.length} 条词条...` }));
      await VocabStore.bulkImportByPriority(vocab);
      VocabStore.setSyncCompleted();
    } catch (e) {
      console.error('词库初始化失败:', e);
    }
    // syncStatus.active 变化会触发下面的 effect 重新加载 vocab，无需 reload
    setSyncStatus({ active: false, progress: '' });
  };

  useEffect(() => {
    VocabStore.initializeDefaultBooks();
    autoInitData();
    const bl = VocabStore.getBooks();
    setBooks(bl);
    if (bl.length > 0) setCurrentBook(bl[0].id);
  }, []);

  useEffect(() => {
    if (currentBook) setVocab(VocabStore.getAll(currentBook));
    setStats(VocabStore.getStats());
  }, [currentBook, syncStatus.active]);

  const handleCreateBook = () => {
    if (newBookName.trim()) {
      const nb = VocabStore.createBook(newBookName.trim());
      setBooks(VocabStore.getBooks());
      setCurrentBook(nb.id);
      setNewBookName('');
      setShowNewBookForm(false);
    }
  };

  const handleScore = (id, isCorrect) => {
    const newList = vocab.map(w => {
      if (w.id === id) {
        const { nextReview, newStep } = VocabStore.calculateNextReview(w.step, isCorrect);
        return { ...w, step: newStep, nextReview };
      }
      return w;
    });
    setVocab(newList);
    VocabStore.update(newList);
    setShowAnswer(false);
  };

  const startTest = (mode) => {
    if (vocab.length < 4) return alert('单词量不足');
    setTestMode(mode);
    setTestScore(0);
    setCurrentTestIndex(0);
    setTestResults([]);
    setUserAnswer('');
    setSelectedOption(null);
    setTestFeedback({ status: 'idle', submittedAnswer: '' });
    setTestWords(shuffle(vocab).slice(0, 10));
    setIsTesting(true);
  };

  // 1. 处理答题，仅展示反馈，不自动跳转
  const handleTestAnswer = (isCorrect, answer) => {
    if (testFeedback.status !== 'idle') return;
    const current = testWords[currentTestIndex];
    setTestFeedback({ status: isCorrect ? 'correct' : 'incorrect', submittedAnswer: answer });
    setTestResults(prev => [...prev, { word: current.word, translation: current.translation, userAnswer: answer, isCorrect }]);
    if (isCorrect) setTestScore(s => s + 1);
  };

  // 2. 处理手动跳转到下一题
  const handleNextQuestion = () => {
    if (currentTestIndex + 1 < testWords.length) {
      setCurrentTestIndex(i => i + 1);
      setUserAnswer('');
      setSelectedOption(null);
      setTestFeedback({ status: 'idle', submittedAnswer: '' });
    } else {
      setIsTesting(false); // 所有题目做完
    }
  };

  const distractors = useMemo(() => {
    if (!isTesting || testMode !== 'multiple' || !testWords[currentTestIndex]) return [];
    const current = testWords[currentTestIndex];
    return shuffle(vocab.filter(v => v.word !== current.word)).slice(0, 3).map(v => v.translation);
  }, [isTesting, currentTestIndex, testWords, vocab]);

  // 选项顺序：每题固定一次，避免反馈渲染时重新洗牌
  const currentOptions = useMemo(() => {
    if (!isTesting || testMode !== 'multiple' || !testWords[currentTestIndex]) return [];
    return shuffle([testWords[currentTestIndex].translation, ...distractors]);
  }, [isTesting, currentTestIndex, testWords, distractors, testMode]);

  // --- 界面渲染 ---

  if (syncStatus.active) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="font-bold text-gray-800">{syncStatus.progress}</p>
      </div>
    );
  }

  if (isReviewing && todayWords.length > 0) {
    const current = todayWords[0];
    return (
      <div className="h-full bg-gray-900 flex flex-col items-center justify-center p-6 text-white">
        <div className="bg-white text-gray-900 w-full max-w-md rounded-[3rem] p-10 text-center shadow-2xl">
          <div className="text-gray-400 text-sm mb-6">剩余待复习: {todayWords.length}</div>
          <div className="flex items-center justify-center gap-4 mb-10">
            <h1 className="text-5xl font-black">{current.word}</h1>
            <button onClick={() => speak(current.word)} className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-xl">🔊</button>
          </div>
          {showAnswer ? (
            <div className="animate-in fade-in duration-300">
              <p className="text-2xl text-blue-600 mb-10">{current.translation}</p>
              <div className="flex gap-4">
                <button onClick={() => handleScore(current.id, false)} className="flex-1 py-4 bg-gray-100 rounded-2xl font-bold">不认识</button>
                <button onClick={() => handleScore(current.id, true)} className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg">认识</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowAnswer(true)} className="w-full py-5 bg-blue-50 text-blue-600 rounded-2xl font-bold">查看答案</button>
          )}
        </div>
        <button onClick={() => setIsReviewing(false)} className="mt-10 text-gray-500 hover:text-white transition-colors">退出复习</button>
      </div>
    );
  }

  if (isTesting && testWords.length > 0) {
    const current = testWords[currentTestIndex];
    const options = currentOptions;
    const isFeedback = testFeedback.status !== 'idle';
    const isLastQuestion = currentTestIndex + 1 === testWords.length;

    return (
      <div className="h-full bg-gray-900 flex flex-col items-center justify-center p-6 text-white">
        <div className="bg-white text-gray-900 w-full max-w-md rounded-[3rem] p-10 text-center shadow-2xl relative overflow-hidden">
          {/* 状态条 */}
          {isFeedback && (
            <div className={`absolute top-0 left-0 w-full py-2 font-bold text-white transition-all ${testFeedback.status === 'correct' ? 'bg-green-500' : 'bg-red-500'}`}>
              {testFeedback.status === 'correct' ? '✓ 正确' : '✗ 错误'}
            </div>
          )}

          <div className="text-gray-400 text-sm mb-6 mt-4">第 {currentTestIndex + 1} / {testWords.length} 题</div>
          
          {testMode === 'multiple' ? (
            <div>
              <div className="flex items-center justify-center gap-4 mb-8">
                <h1 className="text-4xl font-black">{current.word}</h1>
                <button onClick={() => speak(current.word)} className="text-xl">🔊</button>
              </div>
              <div className="space-y-3">
                {options.map((opt, i) => {
                  let btnClass = "bg-gray-100 text-gray-600";
                  if (isFeedback) {
                    if (opt === current.translation) btnClass = "bg-green-500 text-white";
                    else if (opt === testFeedback.submittedAnswer && testFeedback.status === 'incorrect') btnClass = "bg-red-500 text-white";
                  }

                  return (
                    <button key={i} disabled={isFeedback}
                      onClick={() => { setSelectedOption(opt); handleTestAnswer(opt === current.translation, opt); }}
                      className={`w-full py-4 rounded-2xl font-bold transition-all ${btnClass}`}>
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-center gap-4 mb-4">
                <h1 className="text-2xl font-black">{current.translation}</h1>
                <button onClick={() => speak(current.word)} className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-xl">🔊</button>
              </div>
              
              {!isFeedback ? (
                <div className="mb-6">
                  <p className="text-gray-400 text-sm mb-4">听发音并拼写</p>
                  <input value={userAnswer} onChange={e => setUserAnswer(e.target.value)} 
                    onKeyDown={e => e.key === 'Enter' && handleTestAnswer(userAnswer.trim().toLowerCase() === current.word.toLowerCase(), userAnswer)}
                    className="w-full px-6 py-4 border rounded-xl text-center text-xl mb-4 outline-none focus:ring-2 focus:ring-blue-500" placeholder="输入单词" autoFocus />
                  <button onClick={() => handleTestAnswer(userAnswer.trim().toLowerCase() === current.word.toLowerCase(), userAnswer)} className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold">提交回答</button>
                </div>
              ) : (
                <div className="py-6 animate-in zoom-in duration-300">
                  <p className="text-sm text-gray-400 mb-1">正确单词：</p>
                  <p className="text-4xl font-black text-blue-600 mb-4">{current.word}</p>
                </div>
              )}
            </div>
          )}

          {/* 只有在回答后才显示的“下一题”按钮 */}
          {isFeedback && (
            <button onClick={handleNextQuestion} 
              className="mt-8 w-full py-4 bg-gray-900 text-white rounded-2xl font-bold animate-in slide-in-from-bottom-2">
              {isLastQuestion ? '查看最终结果' : '下一题 →'}
            </button>
          )}
        </div>
        
        {/* 随时可以点击的退出按钮 */}
        <button onClick={() => setIsTesting(false)} className="mt-10 text-gray-500 hover:text-white transition-colors">退出测试</button>
      </div>
    );
  }

  if (testResults.length > 0 && !isTesting) {
    const percent = testResults.length > 0 ? Math.round((testScore / testResults.length) * 100) : 0;
    return (
      <div className="h-full bg-gray-900 flex flex-col items-center justify-center p-6 text-white">
        <div className="bg-white text-gray-900 w-full max-w-md rounded-[3rem] p-10 text-center shadow-2xl">
          <h1 className="text-3xl font-black mb-4">测试得分</h1>
          <p className="text-6xl font-black text-blue-600 mb-8">{percent}%</p>
          <p className="text-sm text-gray-500 mb-6">{testScore} / {testResults.length}</p>
          <div className="text-left mb-8 max-h-40 overflow-y-auto space-y-2">
            {testResults.map((r, i) => (
              <div key={i} className={`p-2 rounded-lg text-sm ${r.isCorrect ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {r.word}: {r.isCorrect ? '✓ 正确' : `✗ 错填(${r.userAnswer || '空'})`}
              </div>
            ))}
          </div>
          <button onClick={() => setTestResults([])} className="w-full py-4 bg-gray-100 rounded-2xl font-bold">返回列表</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 overflow-hidden">
      <div className="max-w-4xl mx-auto w-full flex flex-col h-full p-6 md:p-12">
        <div className="mb-8">
          <div className="flex justify-between items-end mb-4">
            <div>
              <h1 className="text-3xl font-black text-gray-900">我的生词本</h1>
              <p className="text-gray-400 text-sm mt-1">Spaced Repetition System</p>
            </div>
            <button onClick={() => {
              if (!currentBook) return;
              if (window.confirm('确定清空本？')) {
                // 仅从当前生词本中移除引用，若单词还属于其他本则保留
                const updated = VocabStore.getAll()
                  .map(w => ({ ...w, books: (w.books || []).filter(id => id !== currentBook) }))
                  .filter(w => w.books.length > 0);
                VocabStore.update(updated);
                setVocab([]);
              }
            }} className="text-xs font-bold text-red-300 px-3 py-1.5 rounded-lg border border-red-100 hover:bg-red-50">清空当前本</button>
          </div>
          
          <div className="flex flex-wrap gap-2 mb-4">
            {books.map(b => (
              <div key={b.id} className="relative group">
                <button onClick={() => setCurrentBook(b.id)} className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${currentBook === b.id ? 'bg-blue-600 text-white shadow-lg' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {b.name}
                </button>
                {!b.isDefault && (
                  <button onClick={() => { if(window.confirm('删吗？')) { VocabStore.deleteBook(b.id); setBooks(VocabStore.getBooks()); if(currentBook === b.id) setCurrentBook('cet6'); } }} 
                  className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-[10px] hidden group-hover:flex items-center justify-center">×</button>
                )}
              </div>
            ))}
            {showNewBookForm ? (
              <div className="flex items-center gap-2">
                <input value={newBookName} onChange={e => setNewBookName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCreateBook()} className="px-3 py-1 border rounded-full text-sm w-24 focus:ring-2 focus:ring-blue-500 outline-none" placeholder="名称" />
                <button onClick={handleCreateBook} className="text-blue-600 text-sm font-bold">添加</button>
                <button onClick={() => setShowNewBookForm(false)} className="text-gray-400 text-sm">取消</button>
              </div>
            ) : (
              <button onClick={() => setShowNewBookForm(true)} className="px-4 py-2 bg-gray-200 text-gray-500 rounded-full text-sm font-medium hover:bg-gray-300">+ 新建</button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-[2rem] p-8 mb-8 shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <div>
              <div className="text-4xl font-black">{todayWords.length}</div>
              <div className="text-gray-400 text-sm">今日待复习</div>
            </div>
            <button disabled={todayWords.length === 0} onClick={() => setIsReviewing(true)} className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold disabled:bg-gray-100 shadow-lg shadow-blue-100">立即复习</button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <button onClick={() => startTest('multiple')} className="py-3 bg-purple-50 text-purple-600 rounded-xl font-bold hover:bg-purple-100 transition-colors">📋 选择测试</button>
            <button onClick={() => startTest('fill')} className="py-3 bg-green-50 text-green-600 rounded-xl font-bold hover:bg-green-100 transition-colors">✏️ 拼写测试</button>
          </div>
        </div>

        <div className="flex-1 min-h-0 bg-white rounded-3xl p-4 shadow-sm">
          <Virtuoso
            data={vocab}
            itemContent={(index, word) => (
              <div className="flex justify-between items-center p-4 border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-gray-800 text-lg">{word.word}</span>
                    <button onClick={() => speak(word.word)} className="text-blue-400 text-sm hover:scale-110 transition-transform">🔊</button>
                  </div>
                  <div className="text-gray-400 text-sm truncate max-w-xs">{word.translation}</div>
                </div>
                <div className="flex gap-1">
                  {[1,2,3,4,5].map(i => <div key={i} className={`w-1.5 h-4 rounded-full ${word.step >= i ? 'bg-green-400' : 'bg-gray-100'}`} />)}
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </div>
  );
}