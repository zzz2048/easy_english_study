// src/services/audioPlayer.js

// 全局音频对象，确保每次只播放一个音频
let currentAudio = null;

export const playPronunciation = (text, isIPA = false) => {
  // 1. 停止当前正在播放的音频
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  
  // 2. 停止语音合成
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }

  // 3. 直接使用网络音频（最可靠的方式）
  let audioUrl = '';

  if (isIPA) {
    // 针对音标：使用有道音标专线（MP3文件）
    const symbol = text.replace(/\//g, '').trim();
    audioUrl = `https://dict.youdao.com/dictvoice?audio=%5B${encodeURIComponent(symbol)}%5D&type=1`;
  } else {
    // 针对单词：使用有道真人单词专线（MP3文件）
    // type=1 是英音，type=2 是美音
    audioUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=1`;
  }

  // 4. 创建并播放音频
  try {
    currentAudio = new Audio(audioUrl);
    
    // 设置音频属性
    currentAudio.crossOrigin = 'anonymous';
    currentAudio.preload = 'auto';
    
    // 直接播放，不等待加载完成（移动端需要直接用户交互触发）
    currentAudio.play().then(() => {
      console.log('音频播放成功');
    }).catch(err => {
      console.warn('音频播放失败:', err);
      
      // 降级方案：使用浏览器语音合成
      if ('speechSynthesis' in window) {
        try {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'en-GB';
          utterance.rate = 0.9;
          window.speechSynthesis.speak(utterance);
          console.log('使用语音合成播放');
        } catch (synthErr) {
          console.error('语音合成也失败:', synthErr);
        }
      }
    });
  } catch (err) {
    console.error('音频初始化失败:', err);
  }
};