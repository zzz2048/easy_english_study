import React, { useState, useEffect } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { VocabStore } from '../services/storage';

export default function VocabBook() {
  const [vocab, setVocab] = useState([]);
  const [isReviewing, setIsReviewing] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testMode, setTestMode] = useState('multiple'); // multiple, fill, listening
  const [testWords, setTestWords] = useState([]);
  const [currentTestIndex, setCurrentTestIndex] = useState(0);
  const [testScore, setTestScore] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [testResults, setTestResults] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null); // 跟踪用户选择的选项
  const [stats, setStats] = useState({}); // 学习统计

  useEffect(() => {
    setVocab(VocabStore.getAll());
    setStats(VocabStore.getStats());
  }, []);

  // 修复点 2：清空功能
  const handleClearAll = () => {
    if (window.confirm('⚠️ 确定要清空生词本中的所有单词吗？此操作不可撤销！')) {
      VocabStore.update([]); // 清空本地存储
      setVocab([]); // 清空当前状态
    }
  };

  const todayWords = vocab.filter(v => new Date(v.nextReview) <= new Date());

  const handleScore = (id, isCorrect) => {
    const newList = vocab.map(w => {
      if (w.id === id) {
        // 使用优化的复习算法
        const { nextReview, newDifficulty, newStep } = VocabStore.calculateNextReview(
          w.step,
          isCorrect,
          w.difficulty || 0.5
        );
        
        // 更新复习历史
        const newReviewHistory = [...(w.reviewHistory || []), {
          date: new Date().toISOString(),
          isCorrect,
          difficulty: newDifficulty
        }].slice(-10); // 只保留最近10次复习记录
        
        return { 
          ...w, 
          step: newStep, 
          nextReview,
          difficulty: newDifficulty,
          reviewHistory: newReviewHistory
        };
      }
      return w;
    });
    
    setVocab(newList);
    VocabStore.update(newList);
    
    // 更新学习统计
    const stats = VocabStore.getStats();
    stats.reviewCount += 1;
    if (isCorrect) {
      stats.correctCount += 1;
    }
    
    // 更新连续学习天数
    const today = new Date().toDateString();
    const lastStudyDate = stats.lastStudyDate ? new Date(stats.lastStudyDate).toDateString() : null;
    if (lastStudyDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (lastStudyDate === yesterday.toDateString()) {
        stats.streak += 1;
      } else {
        stats.streak = 1;
      }
      stats.lastStudyDate = new Date().toISOString();
    }
    
    // 更新总单词数和已学习单词数
    stats.totalWords = vocab.length;
    stats.learnedWords = vocab.filter(w => w.step >= 3).length;
    
    VocabStore.updateStats(stats);
    
    setShowAnswer(false);
  };

  // 单词测试功能
  const startTest = (mode) => {
    if (vocab.length < 4) {
      alert('生词本中的单词数量不足，至少需要4个单词才能进行测试');
      return;
    }
    
    setTestMode(mode);
    setTestScore(0);
    setCurrentTestIndex(0);
    setTestResults([]);
    setUserAnswer('');
    setSelectedOption(null);
    
    // 随机选择10个单词作为测试题目
    const shuffled = [...vocab].sort(() => Math.random() - 0.5);
    const selectedWords = shuffled.slice(0, Math.min(10, vocab.length));
    setTestWords(selectedWords);
    setIsTesting(true);
  };

  const handleTestAnswer = (isCorrect, answer = '') => {
    const currentWord = testWords[currentTestIndex];
    setTestResults(prev => [...prev, {
      word: currentWord.word,
      translation: currentWord.translation,
      userAnswer: answer,
      isCorrect
    }]);
    
    if (isCorrect) {
      setTestScore(prev => prev + 1);
    }
    
    // 延迟后进入下一题，让用户看到选择结果
    setTimeout(() => {
      const nextIndex = currentTestIndex + 1;
      if (nextIndex < testWords.length) {
        setCurrentTestIndex(nextIndex);
        setUserAnswer('');
        setSelectedOption(null);
      } else {
        // 测试结束
        setIsTesting(false);
      }
    }, 1000); // 1秒后进入下一题
  };

  const generateDistractors = (correctAnswer, count = 3) => {
    const distractors = new Set();
    while (distractors.size < count && distractors.size < vocab.length - 1) {
      const randomWord = vocab[Math.floor(Math.random() * vocab.length)];
      if (randomWord.translation !== correctAnswer) {
        distractors.add(randomWord.translation);
      }
    }
    return Array.from(distractors);
  };

  if (isReviewing && todayWords.length > 0) {
    const current = todayWords[0];
    return (
      <div className="h-full bg-gray-900 flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
        <div className="bg-white w-full max-w-md rounded-[3rem] p-10 text-center shadow-2xl relative">
          <div className="text-gray-300 text-sm mb-10">剩余待复习: {todayWords.length}</div>
          <h1 className="text-5xl font-black mb-10 tracking-tight">{current.word}</h1>
          {showAnswer ? (
            <div className="animate-in slide-in-from-bottom-4 duration-300">
              <p className="text-2xl text-blue-600 mb-10 font-medium">{current.translation}</p>
              <div className="flex gap-4">
                <button onClick={() => handleScore(current.id, false)} className="flex-1 py-4 bg-gray-100 rounded-2xl font-bold text-gray-400 active:scale-95 transition-all">不认识</button>
                <button onClick={() => handleScore(current.id, true)} className="flex-1 py-4 bg-blue-600 rounded-2xl font-bold text-white shadow-lg active:scale-95 transition-all">认识</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowAnswer(true)} className="w-full py-5 bg-blue-50 text-blue-600 rounded-2xl font-bold active:scale-95 transition-all">查看答案</button>
          )}
        </div>
        <button onClick={() => setIsReviewing(false)} className="mt-10 text-gray-500 hover:text-white transition-colors">退出复习</button>
      </div>
    );
  }

  // 测试界面
  if (isTesting && testWords.length > 0) {
    const current = testWords[currentTestIndex];
    
    return (
      <div className="h-full bg-gray-900 flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
        <div className="bg-white w-full max-w-md rounded-[3rem] p-10 text-center shadow-2xl relative">
          <div className="text-gray-300 text-sm mb-6">
            第 {currentTestIndex + 1} / {testWords.length} 题
          </div>
          
          {testMode === 'multiple' && (
            <div>
              <h1 className="text-4xl font-black mb-8 tracking-tight">{current.word}</h1>
              <p className="text-gray-500 mb-8">选择正确的翻译</p>
              
              {(() => {
                const distractors = generateDistractors(current.translation);
                const options = [current.translation, ...distractors].sort(() => Math.random() - 0.5);
                return (
                  <div className="space-y-3">
                    {options.map((option, index) => {
                      const isSelected = selectedOption === option;
                      const isCorrect = option === current.translation;
                      
                      return (
                        <button
                          key={index}
                          onClick={() => {
                            setSelectedOption(option);
                            handleTestAnswer(isCorrect, option);
                          }}
                          disabled={isSelected}
                          className={`w-full py-4 rounded-2xl font-bold active:scale-95 transition-all ${
                            isSelected
                              ? isCorrect
                                ? 'bg-green-600 text-white shadow-lg'
                                : 'bg-red-600 text-white shadow-lg'
                              : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}
          
          {testMode === 'fill' && (
            <div>
              <h1 className="text-2xl font-black mb-4 tracking-tight">{current.translation}</h1>
              <p className="text-gray-500 mb-8">请输入对应的英文单词</p>
              
              <input
                type="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTestAnswer(userAnswer.toLowerCase() === current.word.toLowerCase(), userAnswer)}
                className="w-full px-6 py-4 border border-gray-200 rounded-xl text-center text-xl mb-4"
                placeholder="请输入英文单词"
              />
              
              <button
                onClick={() => handleTestAnswer(userAnswer.toLowerCase() === current.word.toLowerCase(), userAnswer)}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg active:scale-95 transition-all"
              >
                提交答案
              </button>
            </div>
          )}
        </div>
        <button onClick={() => setIsTesting(false)} className="mt-10 text-gray-500 hover:text-white transition-colors">退出测试</button>
      </div>
    );
  }

  // 测试结果界面
  if (testResults.length > 0 && !isTesting) {
    return (
      <div className="h-full bg-gray-900 flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
        <div className="bg-white w-full max-w-md rounded-[3rem] p-10 text-center shadow-2xl relative">
          <h1 className="text-3xl font-black mb-4">测试完成！</h1>
          <p className="text-5xl font-black text-blue-600 mb-8">
            {testScore} / {testWords.length}
          </p>
          <div className="mb-8">
            <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-blue-600 transition-all duration-1000"
                style={{ width: `${(testScore / testWords.length) * 100}%` }}
              ></div>
            </div>
            <p className="text-gray-500 mt-2">
              正确率: {Math.round((testScore / testWords.length) * 100)}%
            </p>
          </div>
          
          <div className="space-y-3 mb-8">
            {testResults.slice(0, 3).map((result, index) => (
              <div key={index} className={`p-3 rounded-lg ${
                result.isCorrect ? 'bg-green-50' : 'bg-red-50'
              }`}>
                <div className="font-bold">{result.word}</div>
                <div className="text-sm text-gray-600">{result.translation}</div>
                {!result.isCorrect && (
                  <div className="text-sm text-red-500">你的答案: {result.userAnswer}</div>
                )}
              </div>
            ))}
          </div>
          
          <div className="flex gap-4">
            <button
              onClick={() => setTestResults([])}
              className="flex-1 py-4 bg-gray-100 rounded-2xl font-bold text-gray-800 active:scale-95 transition-all"
            >
              返回主页
            </button>
            <button
              onClick={() => startTest(testMode)}
              className="flex-1 py-4 bg-blue-600 rounded-2xl font-bold text-white shadow-lg active:scale-95 transition-all"
            >
              重新测试
            </button>
          </div>
        </div>
      </div>
    );
  }



  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="max-w-4xl mx-auto w-full flex flex-col h-full p-6 md:p-12">
        
        {/* 顶部标题与清空按钮 */}
        <div className="flex justify-between items-end mb-8">
          <div>
            <h1 className="text-3xl font-black text-gray-900">我的生词本</h1>
            <p className="text-gray-400 text-sm mt-1">基于记忆曲线的单词库</p>
          </div>
          <button 
            onClick={handleClearAll}
            className="text-xs font-bold text-red-300 hover:text-red-500 border border-red-100 hover:border-red-200 px-3 py-1.5 rounded-lg transition-all"
          >
            清空列表
          </button>
        </div>
        
        {/* 学习统计卡片 */}
        <div className="bg-white rounded-[2rem] p-8 mb-8 border border-gray-100 shadow-sm">
          <div className="text-gray-400 text-[10px] mb-6 uppercase tracking-[0.2em] font-black">Learning Stats</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
            <div className="text-center">
              <div className="text-3xl font-black text-blue-600 mb-1">{stats.streak || 0}</div>
              <div className="text-sm text-gray-500">连续学习天数</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-black text-green-600 mb-1">{Math.round(((stats.correctCount || 0) / (stats.reviewCount || 1)) * 100)}%</div>
              <div className="text-sm text-gray-500">正确率</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-black text-purple-600 mb-1">{stats.learnedWords || 0}</div>
              <div className="text-sm text-gray-500">已掌握单词</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-black text-orange-600 mb-1">{stats.reviewCount || 0}</div>
              <div className="text-sm text-gray-500">总复习次数</div>
            </div>
          </div>
          
          <div className="border-t border-gray-100 pt-6">
            <div className="flex justify-between items-end mb-6">
              <div>
                <div className="text-gray-400 text-[10px] mb-1 uppercase tracking-[0.2em] font-black">Memory Task</div>
                <div className="text-4xl font-black">{todayWords.length} <span className="text-lg font-normal text-gray-300">词待复习</span></div>
              </div>
              <button 
                disabled={todayWords.length === 0}
                onClick={() => setIsReviewing(true)}
                className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 disabled:bg-gray-200 active:scale-95 transition-all"
              >
                立即复习
              </button>
            </div>
            
            {/* 测试功能 */}
            <div className="border-t border-gray-100 pt-6">
              <div className="text-gray-400 text-[10px] mb-4 uppercase tracking-[0.2em] font-black">Word Test</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  disabled={vocab.length < 4}
                  onClick={() => startTest('multiple')}
                  className="px-6 py-3 bg-purple-600 text-white rounded-xl font-bold shadow-lg shadow-purple-200 disabled:bg-gray-200 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <span>📋</span>
                  <span>选择题测试</span>
                </button>
                <button
                  disabled={vocab.length < 4}
                  onClick={() => startTest('fill')}
                  className="px-6 py-3 bg-green-600 text-white rounded-xl font-bold shadow-lg shadow-green-200 disabled:bg-gray-200 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <span>✏️</span>
                  <span>填空题测试</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0">
          <Virtuoso
            data={vocab}
            itemContent={(index, word) => (
              <div className="bg-white p-5 rounded-2xl mb-3 flex justify-between items-center border border-gray-50 shadow-sm mx-1 hover:border-blue-100 transition-all">
                <div className="flex-1 min-w-0 mr-4">
                  <div className="font-bold text-lg text-gray-800">{word.word}</div>
                  <div className="text-gray-400 text-sm truncate">{word.translation}</div>
                </div>
                <div className="flex gap-1 shrink-0">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className={`w-1.5 h-4 rounded-full ${word.step >= i ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.4)]' : 'bg-gray-100'}`} />
                  ))}
                </div>
              </div>
            )}
            components={{ Footer: () => <div className="h-10" /> }}
          />
        </div>
      </div>
    </div>
  );
}