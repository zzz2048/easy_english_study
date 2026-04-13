// src/services/audioPlayer.js
export const playPronunciation = (text, isIPA = false) => {
  // 1. 停止当前所有声音
  window.speechSynthesis.cancel();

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

  // 2. 使用 HTML5 Audio 对象播放（移动端兼容性最好）
  const audio = new Audio(audioUrl);
  
  // 移动端安全锁：音频必须由用户点击触发，我们这里的 onClick 完美符合要求
  audio.play().catch(err => {
    console.warn("播放失败，可能是网络问题或浏览器限制", err);
    
    // 最后的降级手段：尝试使用浏览器合成（虽然不稳，但聊胜于无）
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    window.speechSynthesis.speak(utter);
  });
};