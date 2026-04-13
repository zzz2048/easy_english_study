import React from 'react';
import { NavLink } from 'react-router-dom';
import { FiSearch, FiHeadphones, FiBookOpen } from 'react-icons/fi'; // 引入图标

export default function Navigation() {
  const navItems =[
    { name: '查词', path: '/', icon: <FiSearch size={24} /> },
    { name: '音标', path: '/phonetics', icon: <FiHeadphones size={24} /> },
    { name: '生词本', path: '/vocab', icon: <FiBookOpen size={24} /> },
  ];

  return (
    <>
      {/* ---------- PC 端侧边栏 (宽度>=768px 显示) ---------- */}
      <nav className="hidden md:flex flex-col w-64 h-full bg-white border-r border-gray-200 px-4 py-8 z-10 shadow-sm">
        <div className="text-2xl font-bold text-blue-600 mb-10 px-4">WordMaster</div>
        <div className="flex flex-col gap-2">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-4 px-4 py-3 rounded-xl transition-colors text-lg font-medium ${
                  isActive ? 'bg-blue-50 text-blue-600' : 'text-gray-500 hover:bg-gray-100'
                }`
              }
            >
              {item.icon}
              {item.name}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* ---------- 移动端底部导航 (宽度<768px 显示) ---------- */}
      {/* fixed bottom-0: 固定在屏幕底部，方便拇指点击 */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full h-16 bg-white border-t border-gray-200 flex justify-around items-center z-50 pb-safe">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center w-full h-full space-y-1 ${
                isActive ? 'text-blue-600' : 'text-gray-400'
              }`
            }
          >
            {item.icon}
            <span className="text-[10px] font-medium">{item.name}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}