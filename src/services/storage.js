const VOCAB_KEY = 'wordmaster_vocab';
const BOOKS_KEY = 'wordmaster_books';
const STATS_KEY = 'wordmaster_stats';
// v2: 改为本地 JSON 数据源；老用户的 v1 标记自动失效，触发重新分拣
const SYNC_KEY = 'wordmaster_sync_completed_v2';

export const VocabStore = {
  // --- 同步状态管理 ---
  isSyncCompleted: () => localStorage.getItem(SYNC_KEY) === 'true',
  setSyncCompleted: () => localStorage.setItem(SYNC_KEY, 'true'),

  // --- 生词本管理 ---
  getBooks: () => JSON.parse(localStorage.getItem(BOOKS_KEY) || '[]'),
  
  createBook: (name) => {
    const books = VocabStore.getBooks();
    const newBook = { id: `book_${Date.now()}`, name, isDefault: false };
    localStorage.setItem(BOOKS_KEY, JSON.stringify([...books, newBook]));
    return newBook;
  },

  deleteBook: (bookId) => {
    const books = VocabStore.getBooks();
    const bookToDelete = books.find(b => b.id === bookId);
    if (bookToDelete?.isDefault) return false;

    const updatedBooks = books.filter(b => b.id !== bookId);
    localStorage.setItem(BOOKS_KEY, JSON.stringify(updatedBooks));

    const allWords = VocabStore.getAll();
    const updatedWords = allWords.map(word => ({
      ...word,
      books: word.books.filter(id => id !== bookId)
    })).filter(word => word.books.length > 0);

    localStorage.setItem(VOCAB_KEY, JSON.stringify(updatedWords));
    return true;
  },

  // --- 单词管理 ---
  getAll: (bookId = null) => {
    const allWords = JSON.parse(localStorage.getItem(VOCAB_KEY) || '[]');
    if (!bookId) return allWords;
    return allWords.filter(word => word.books.includes(bookId));
  },

  // 优先级自动分拣
  bulkImportByPriority: async (words) => {
    const allWords = JSON.parse(localStorage.getItem(VOCAB_KEY) || '[]');
    const existingWordsSet = new Set(allWords.map(w => w.word.toLowerCase()));
    const importedWords = [];
    const now = new Date().toISOString();
    
    for (const word of words) {
      const lowerWord = word.word.toLowerCase();
      if (existingWordsSet.has(lowerWord)) continue;

      const tag = (word.tag || '').toLowerCase();
      let targetBookId = null;

      if (tag.includes('cet6')) targetBookId = 'cet6';
      else if (tag.includes('cet4')) targetBookId = 'cet4';
      else if (tag.includes('ky') || tag.includes('考研')) targetBookId = 'kaoyan';

      if (targetBookId) {
        importedWords.push({
          ...word,
          id: `w_${Math.random().toString(36).slice(2, 11)}`,
          step: 0,
          nextReview: now,
          difficulty: 0.5,
          reviewHistory: [],
          books: [targetBookId]
        });
        existingWordsSet.add(lowerWord);
      }
    }

    if (importedWords.length > 0) {
      localStorage.setItem(VOCAB_KEY, JSON.stringify([...allWords, ...importedWords]));
      return importedWords.length;
    }
    return 0;
  },

  update: (newList) => localStorage.setItem(VOCAB_KEY, JSON.stringify(newList)),
  
  updateStats: (stats) => {
    const current = VocabStore.getStats();
    localStorage.setItem(STATS_KEY, JSON.stringify({ ...current, ...stats }));
  },

  getStats: () => JSON.parse(localStorage.getItem(STATS_KEY) || '{"totalWords": 0, "learnedWords": 0, "reviewCount": 0, "correctCount": 0, "streak": 0, "lastStudyDate": null}'),
  
  initializeDefaultBooks: () => {
    if (VocabStore.getBooks().length === 0) {
      const defaultBooks = [
        { id: 'cet6', name: 'CET6', isDefault: true },
        { id: 'cet4', name: 'CET4', isDefault: true },
        { id: 'kaoyan', name: '考研单词', isDefault: true }
      ];
      localStorage.setItem(BOOKS_KEY, JSON.stringify(defaultBooks));
    }
  },

  calculateNextReview: (step, isCorrect) => {
    const baseIntervals = [0, 1, 2, 4, 7, 15, 30, 60, 90, 180, 365];
    const nextDate = new Date();
    const interval = isCorrect ? baseIntervals[Math.min(step + 1, baseIntervals.length - 1)] : 0;
    nextDate.setDate(nextDate.getDate() + interval);
    return { nextReview: nextDate.toISOString(), newStep: isCorrect ? step + 1 : 0 };
  }
};