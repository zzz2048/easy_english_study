import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://bottbcurhfjwuldmqubf.supabase.co'
const supabaseKey = 'sb_publishable_ZDe97PiJkSMP1gzTofRhNg_c__lK9GT'
export const supabase = createClient(supabaseUrl, supabaseKey)

// 收藏生词并初始化记忆曲线时间
export async function addWordToVocab(userId, word) {
  const { data, error } = await supabase
    .from('vocabulary')
    .insert([
      { 
        user_id: userId, 
        word: word, 
        step: 1, // 记忆阶段 (1-5)
        next_review: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 明天复习
      }
    ]);
  return { data, error };
}