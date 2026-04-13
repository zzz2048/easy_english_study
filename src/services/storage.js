const KEY = 'wordmaster_vocab';
const STATS_KEY = 'wordmaster_stats';

export const VocabStore = {
  getAll: () => JSON.parse(localStorage.getItem(KEY) || '[]'),
  
  add: (word) => {
    const list = VocabStore.getAll();
    if (list.find(i => i.word === word.word)) return false;
    
    const newList = [{
      ...word,
      id: Date.now(),
      step: 0,
      nextReview: new Date().toISOString(),
      difficulty: 0.5, // 初始难度
      reviewHistory: [] // 复习历史
    }, ...list];
    
    localStorage.setItem(KEY, JSON.stringify(newList));
    return true;
  },

  update: (newList) => {
    localStorage.setItem(KEY, JSON.stringify(newList));
  },

  // 优化的复习间隔计算
  calculateNextReview: (step, isCorrect, difficulty) => {
    // 基于艾宾浩斯遗忘曲线的间隔
    const baseIntervals = [0, 1, 2, 4, 7, 15, 30, 60, 90, 180, 365];
    
    // 根据用户表现调整难度
    const newDifficulty = isCorrect 
      ? Math.max(0.1, difficulty - 0.1) 
      : Math.min(0.9, difficulty + 0.1);
    
    // 根据难度调整间隔
    const intervalMultiplier = 2 - newDifficulty; // 难度越低，间隔越长
    const intervalIndex = isCorrect ? step + 1 : Math.max(0, step - 1);
    const baseInterval = baseIntervals[Math.min(intervalIndex, baseIntervals.length - 1)];
    const adjustedInterval = Math.round(baseInterval * intervalMultiplier);
    
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + adjustedInterval);
    
    return {
      nextReview: nextDate.toISOString(),
      newDifficulty,
      newStep: isCorrect ? step + 1 : Math.max(0, step - 1)
    };
  },

  // 学习统计
  getStats: () => JSON.parse(localStorage.getItem(STATS_KEY) || '{"totalWords": 0, "learnedWords": 0, "reviewCount": 0, "correctCount": 0, "streak": 0, "lastStudyDate": null}'),

  updateStats: (stats) => {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  }
};