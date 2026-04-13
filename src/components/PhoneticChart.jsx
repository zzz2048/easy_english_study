import React from 'react';
import { playPronunciation } from '../services/audioPlayer';

const vowels =['i:', 'ɪ', 'e', 'æ', 'ɑ:', 'ɒ', 'ɔ:', 'ʊ', 'u:', 'ʌ', 'ɜ:', 'ə']; // 简略示例

export default function PhoneticChart() {
  return (
    <div className="p-4 md:p-8 w-full max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">48个国际音标</h2>
      
      <div className="mb-8">
        <h3 className="text-xl font-semibold mb-4 text-blue-600 border-b pb-2">元音 (Vowels)</h3>
        {/* 响应式网格：手机 4列，平板/电脑 6列 */}
        <div className="grid grid-cols-4 md:grid-cols-6 gap-3 md:gap-4">
          {vowels.map((symbol, idx) => (
            <button
              key={idx}
              onClick={() => playPronunciation(symbol)}
              // 移动端优先：大触控区域 min-h-[60px]
              className="min-h-[60px] bg-white rounded-xl shadow-sm border border-gray-200 hover:bg-blue-50 hover:border-blue-300 transition-all active:scale-95 flex items-center justify-center text-xl md:text-2xl font-medium text-gray-700"
            >
              /{symbol}/
            </button>
          ))}
        </div>
      </div>
      {/* 辅音部分同理... */}
    </div>
  );
}