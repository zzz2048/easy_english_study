import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Navigation from './components/Navigation';
import Dictionary from './pages/Dictionary';
import Phonetics from './pages/Phonetics';
import VocabBook from './pages/VocabBook';

export default function App() {
  return (
    // md:flex-row: PC端横向排列 (左导航, 右内容)
    // flex-col: 移动端纵向排列 (上内容, 下导航)
    <div className="flex flex-col md:flex-row h-screen w-full overflow-hidden bg-gray-50">
      
      {/* 导航栏组件 (自适应PC侧边栏/移动底部栏) */}
      <Navigation />

      {/* 主内容区域，增加 pb-16 以防止移动端底部导航挡住内容 */}
      <main className="flex-1 overflow-y-auto pb-16 md:pb-0 hide-scrollbar relative">
        <Routes>
          <Route path="/" element={<Dictionary />} />
          <Route path="/phonetics" element={<Phonetics />} />
          <Route path="/vocab" element={<VocabBook />} />
        </Routes>
      </main>

    </div>
  );
}