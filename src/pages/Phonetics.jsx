import React from 'react';
import { playPronunciation } from '../services/audioPlayer';

export default function Phonetics() {
  // 1. 单元音 (Monophthongs) - 分为长元音和短元音
  const monophthongs = [
    { ipa: 'i:', desc: '长元音' }, { ipa: 'ɪ', desc: '短元音' },
    { ipa: 'e', desc: '短元音' }, { ipa: 'æ', desc: '短元音' },
    { ipa: 'ɜ:', desc: '长元音' }, { ipa: 'ə', desc: '短元音' },
    { ipa: 'ʌ', desc: '短元音' }, { ipa: 'u:', desc: '长元音' },
    { ipa: 'ʊ', desc: '短元音' }, { ipa: 'ɔ:', desc: '长元音' },
    { ipa: 'ɒ', desc: '短元音' }, { ipa: 'ɑ:', desc: '长元音' }
  ];

  // 2. 双元音 (Diphthongs)
  const diphthongs = [
    { ipa: 'eɪ', desc: '双元音' }, { ipa: 'aɪ', desc: '双元音' },
    { ipa: 'ɔɪ', desc: '双元音' }, { ipa: 'əʊ', desc: '双元音' },
    { ipa: 'aʊ', desc: '双元音' }, { ipa: 'ɪə', desc: '双元音' },
    { ipa: 'eə', desc: '双元音' }, { ipa: 'ʊə', desc: '双元音' }
  ];

  // 3. 辅音 (Consonants) - 清浊成对排列
  const consonants = [
    { ipa: 'p', desc: '清辅音' }, { ipa: 'b', desc: '浊辅音' },
    { ipa: 't', desc: '清辅音' }, { ipa: 'd', desc: '浊辅音' },
    { ipa: 'k', desc: '清辅音' }, { ipa: 'g', desc: '浊辅音' },
    { ipa: 'f', desc: '清辅音' }, { ipa: 'v', desc: '浊辅音' },
    { ipa: 'θ', desc: '清辅音' }, { ipa: 'ð', desc: '浊辅音' },
    { ipa: 's', desc: '清辅音' }, { ipa: 'z', desc: '浊辅音' },
    { ipa: 'ʃ', desc: '清辅音' }, { ipa: 'ʒ', desc: '浊辅音' },
    { ipa: 'tʃ', desc: '清辅音' }, { ipa: 'dʒ', desc: '浊辅音' },
    { ipa: 'tr', desc: '清辅音' }, { ipa: 'dr', desc: '浊辅音' },
    { ipa: 'ts', desc: '清辅音' }, { ipa: 'dz', desc: '浊辅音' },
    { ipa: 'h', desc: '清辅音' }, { ipa: 'm', desc: '浊辅音' },
    { ipa: 'n', desc: '浊辅音' }, { ipa: 'ŋ', desc: '浊辅音' },
    { ipa: 'l', desc: '浊辅音' }, { ipa: 'r', desc: '浊辅音' },
    { ipa: 'j', desc: '浊辅音' }, { ipa: 'w', desc: '浊辅音' }
  ];

  // 渲染音标组的通用函数
  const renderGroup = (title, data, colorClass) => (
    <div className="mb-10">
      <div className="flex items-center gap-3 mb-6">
        <h2 className={`text-xl font-black px-4 py-1 rounded-lg text-white ${colorClass}`}>
          {title}
        </h2>
        <div className="h-[1px] flex-1 bg-gray-200"></div>
      </div>
      
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
        {data.map((item) => (
          <button
            key={item.ipa}
            // 核心修复点：这里显式传递 true，告诉发音引擎这是音标
            onClick={() => playPronunciation(item.ipa, true)}
            className="group relative flex flex-col items-center justify-center p-4 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md hover:border-blue-200 hover:-translate-y-1 active:scale-90 transition-all"
          >
            <span className="text-2xl md:text-3xl font-bold text-gray-800 font-mono">
              /{item.ipa}/
            </span>
            <span className="text-[10px] text-gray-400 mt-1 uppercase tracking-tighter opacity-0 group-hover:opacity-100 transition-opacity">
              {item.desc}
            </span>
            {/* 点击反馈圆点 */}
            <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-blue-400 opacity-0 group-active:opacity-100"></div>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-gray-50 overflow-y-auto custom-scrollbar">
      <div className="max-w-6xl mx-auto w-full p-6 md:p-12">
        
        {/* 标题区 */}
        <div className="mb-12 text-center md:text-left">
          <h1 className="text-4xl font-black text-gray-900 tracking-tight">
            48 <span className="text-blue-600">PHONETICS</span>
          </h1>
          <p className="text-gray-500 mt-2 text-lg">点击下方卡片，聆听国际标准音标真人发音</p>
        </div>

        {/* 单元音板块 */}
        {renderGroup('单元音 Monophthongs', monophthongs, 'bg-blue-600')}

        {/* 双元音板块 */}
        {renderGroup('双元音 Diphthongs', diphthongs, 'bg-indigo-500')}

        {/* 辅音板块 */}
        {renderGroup('辅音 Consonants', consonants, 'bg-emerald-500')}

        {/* 底部提示 */}
        <div className="mt-12 p-8 bg-white rounded-[2rem] border border-dashed border-gray-200 text-center">
          <p className="text-gray-400 text-sm">
            💡 提示：本页发音采用专线真人音频。如果部分音标无法播放，请检查网络连接。
          </p>
        </div>

      </div>
    </div>
  );
}