import React from 'react';
import { playPronunciation } from '../services/audioPlayer';

export default function WordCard({ wordData, onSave, onRelatedClick }) {
  if (!wordData) return null;

  return (
    <div className="bg-white rounded-[2.5rem] p-10 border border-gray-100 shadow-2xl shadow-blue-500/5 relative animate-in fade-in slide-in-from-bottom-4">
      
      {/* 收藏按钮 */}
      <button 
        onClick={onSave} 
        className="absolute top-10 right-10 text-3xl text-gray-200 hover:text-yellow-400 transition-all active:scale-90"
      >
        ★
      </button>
      
      {/* 考纲标签展示区 (CET4, CET6, IELTS 等) */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {wordData.tag && wordData.tag.split(' ').map(t => (
          <span key={t} className="px-2.5 py-1 bg-blue-50 text-blue-500 text-[10px] font-black uppercase rounded-md border border-blue-100 tracking-wider">
            {t}
          </span>
        ))}
        {/* 柯林斯星级 */}
        {wordData.collins && (
          <span className="px-2.5 py-1 bg-orange-50 text-orange-500 text-[10px] font-black rounded-md border border-orange-100">
            COLLINS {wordData.collins}★
          </span>
        )}
      </div>

      {/* 单词头部 */}
      <div className="mb-8">
        <div className="flex items-baseline gap-4 mb-2">
          <h1 className="text-6xl font-black text-gray-900 tracking-tight">
            {wordData.word}
          </h1>
          {/* 词性展示 */}
          <span className="text-gray-300 italic font-serif text-lg">{wordData.pos}</span>
        </div>
        
        <div className="flex items-center gap-4 flex-wrap">
          <span 
            className="text-blue-500 font-mono text-xl sm:text-2xl font-bold whitespace-nowrap cursor-pointer hover:text-blue-700 transition-colors" 
            style={{fontFamily: 'Arial, sans-serif'}}
            onClick={() => playPronunciation(wordData.phonetic, true, wordData.word)}
          >
            {wordData.phonetic}
          </span>
          <button 
            onClick={() => playPronunciation(wordData.word)}
            className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center hover:bg-blue-700 shadow-lg shadow-blue-200 active:scale-90 transition-all flex-shrink-0"
          >
            ▶
          </button>
        </div>
      </div>

      {/* 中文翻译 */}
      <div className="text-2xl text-gray-800 font-medium mb-12 leading-relaxed pl-6 border-l-4 border-blue-500/20">
        {wordData.translation}
      </div>

      {/* 词根网状记忆体系 */}
      {wordData.rootInfo ? (
        <div className="bg-gray-50 rounded-[2rem] p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 bg-blue-600 text-white rounded-lg flex items-center justify-center font-bold shadow-sm">#</div>
            <div>
              <div className="text-blue-900 font-black text-xl">
                {wordData.rootInfo.root}
              </div>
              <div className="text-gray-400 text-xs font-bold uppercase tracking-widest mt-0.5">
                Core Root: {wordData.rootInfo.meaning}
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {wordData.rootInfo.words.map(w => {
              const cleanW = w.trim();
              const isCurrent = cleanW.toLowerCase() === wordData.word.toLowerCase();
              return (
                <button
                  key={w}
                  onClick={() => onRelatedClick(cleanW)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border ${
                    isCurrent 
                    ? 'bg-blue-600 text-white border-blue-600 shadow-md scale-105' 
                    : 'bg-white text-gray-500 border-gray-100 hover:border-blue-400 hover:text-blue-600 hover:shadow-sm'
                  }`}
                >
                  {cleanW}
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-[10px] text-gray-300 font-bold uppercase tracking-widest text-center italic">
            Structure-based Memory Network
          </p>
        </div>
      ) : (
        <div className="text-center p-10 border-2 border-dashed border-gray-100 rounded-[2rem] text-gray-300 italic">
          此单词暂未匹配到词根信息，您可以点击左侧列表探索其他词簇
        </div>
      )}
    </div>
  );
}