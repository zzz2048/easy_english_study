// src/services/audioPlayer.js

// 全局音频对象，确保每次只播放一个音频
let currentAudio = null;

// 音标到本地音频文件的映射
const ipaToAudioMap = {
  // 短元音
  'ɪ': '短元音i.mp3',
  'e': '短元音e.mp3',
  'æ': '短元音æ.mp3',
  'ə': '短元音ə.mp3',
  'ʌ': '短元音Λ.mp3',
  'ʊ': '短元音u.mp3',
  'ɒ': '短元音ɒ.mp3',
  
  // 长元音
  'i:': '长元音i.mp3',
  'ɜ:': '长元音a.mp3',
  'u:': '长元音u.mp3',
  'ɔ:': '长元音ɔ.mp3',
  'ɑ:': '长元音ɑ.mp3',
  
  // 双元音
  'eɪ': '双元音ei.mp3',
  'aɪ': '双元音ai.mp3',
  'ɔɪ': '双元音ɔi.mp3',
  'əʊ': '双元音əu.mp3',
  'aʊ': '双元音au.mp3',
  'ɪə': '双元音iə.mp3',
  'eə': '双元音eə.mp3',
  'ʊə': '双元音uə.mp3',
  
  // 爆破音
  'p': '爆破音p.mp3',
  'b': '爆破音b.mp3',
  't': '爆破音t.mp3',
  'd': '爆破音d.mp3',
  'k': '爆破音k.mp3',
  'g': '爆破音g.mp3',
  
  // 摩擦音
  'f': '摩擦音f.mp3',
  'v': '摩擦音v.mp3',
  'θ': '摩擦音θ.mp3',
  'ð': '摩擦音ð.MP3',
  's': '摩擦音s.mp3',
  'z': '摩擦音z.mp3',
  'ʃ': '摩擦音∫.mp3',
  'ʒ': '摩擦音ʒ.mp3',
  'h': '摩擦音h.mp3',
  'r': '摩擦音r.mp3',
  
  // 破擦音
  'tʃ': '破擦音t∫.mp3',
  'dʒ': '破擦音dʒ.mp3',
  'tr': '破擦音tr.mp3',
  'dr': '破擦音dr.mp3',
  'ts': '破擦音ts.mp3',
  'dz': '破擦音dz.MP3',
  
  // 鼻辅音
  'm': '鼻辅音m.mp3',
  'n': '鼻辅音n.mp3',
  'ŋ': '鼻辅音ŋ.mp3',
  
  // 舌边音
  'l': '舌边音l.mp3',
  
  // 半元音
  'j': '半元音j.mp3',
  'w': '半元音w.mp3'
};

export const playPronunciation = (text, isIPA = false, word = null) => {
  // 1. 停止当前正在播放的音频
  if (currentAudio !== null) {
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
    // 针对音标：如果有单词，优先使用单词发音
    if (word) {
      // 优先使用单词发音
      audioUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=1`;
    } else {
      // 没有单词时，使用本地音频文件
      const audioFileName = ipaToAudioMap[text];
      if (audioFileName) {
        // 使用本地音频文件
        audioUrl = `data/${encodeURIComponent(audioFileName)}`;
      } else {
        // 本地音频文件不存在，使用语音合成
        if ('speechSynthesis' in window) {
          try {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-GB';
            utterance.rate = 0.9;
            utterance.volume = 1.0;
            utterance.pitch = 1.0;
            
            // 添加事件监听器
            utterance.onstart = () => {
              console.log('语音合成开始播放');
            };
            
            utterance.onend = () => {
              console.log('语音合成播放完成');
            };
            
            utterance.onerror = (event) => {
              console.error('语音合成错误:', event.error);
            };
            
            // 取消之前的语音
            window.speechSynthesis.cancel();
            
            // 添加到队列
            window.speechSynthesis.speak(utterance);
            console.log('使用语音合成播放:', text);
          } catch (synthErr) {
            console.error('语音合成也失败:', synthErr);
          }
        }
        return;
      }
    }
  } else {
    // 针对单词：使用有道真人单词专线（MP3文件）
    // type=1 是英音，type=2 是美音
    audioUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=1`;
  }

  // 4. 创建并播放音频
  try {
    if (audioUrl) {
      // 使用更简单直接的方式创建音频对象
      currentAudio = new Audio(audioUrl);
      
      // 尝试直接播放（适用于大多数现代浏览器）
      currentAudio.play().then(() => {
        console.log('音频播放成功');
      }).catch(err => {
        console.warn('音频播放失败:', err);
        
        // 降级方案：使用浏览器语音合成
        if ('speechSynthesis' in window) {
          try {
            // 如果是音标，使用单词进行语音合成
            const synthText = isIPA && word ? word : text;
            const utterance = new SpeechSynthesisUtterance(synthText);
            utterance.lang = 'en-GB';
            utterance.rate = 0.9;
            utterance.volume = 1.0;
            utterance.pitch = 1.0;
            
            // 添加事件监听器
            utterance.onstart = () => {
              console.log('语音合成开始播放');
            };
            
            utterance.onend = () => {
              console.log('语音合成播放完成');
            };
            
            utterance.onerror = (event) => {
              console.error('语音合成错误:', event.error);
            };
            
            // 取消之前的语音
            window.speechSynthesis.cancel();
            
            // 添加到队列
            window.speechSynthesis.speak(utterance);
            console.log('使用语音合成播放:', synthText);
          } catch (synthErr) {
            console.error('语音合成也失败:', synthErr);
          }
        }
      });
    }
  } catch (err) {
    console.error('音频初始化失败:', err);
    
    // 降级方案：使用浏览器语音合成
    if ('speechSynthesis' in window) {
      try {
        // 如果是音标，使用单词进行语音合成
        const synthText = isIPA && word ? word : text;
        const utterance = new SpeechSynthesisUtterance(synthText);
        utterance.lang = 'en-GB';
        utterance.rate = 0.9;
        utterance.volume = 1.0;
        utterance.pitch = 1.0;
        
        // 添加事件监听器
        utterance.onstart = () => {
          console.log('语音合成开始播放');
        };
        
        utterance.onend = () => {
          console.log('语音合成播放完成');
        };
        
        utterance.onerror = (event) => {
          console.error('语音合成错误:', event.error);
        };
        
        // 取消之前的语音
        window.speechSynthesis.cancel();
        
        // 添加到队列
        window.speechSynthesis.speak(utterance);
        console.log('使用语音合成播放:', synthText);
      } catch (synthErr) {
        console.error('语音合成也失败:', synthErr);
      }
    }
  }
};