
import React, { useState, useMemo } from 'react';
import { Stage, TrialConfig, Product, SurveyData, ParticipantInfo, TrialResult } from './types';
import { TRIALS } from './data';

/**
 * 外部定义 LikertScale 组件，防止重新渲染时组件被销毁重造。
 * 解决用户反馈的“跳题”和布局闪烁问题。
 */
const LikertScale: React.FC<{ 
  label: string, 
  value: number, 
  onChange: (val: number) => void 
}> = ({ label, value, onChange }) => (
  <div className="space-y-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
    <label className="block text-sm font-black text-slate-800 leading-tight">{label}</label>
    <div className="flex justify-between items-center gap-2">
      {[1, 2, 3, 4, 5].map(num => (
        <button
          key={num}
          type="button"
          onClick={() => onChange(num)}
          className={`flex-1 py-4 rounded-xl border-2 font-black text-lg transition-all duration-200 ${
            value === num 
              ? 'bg-blue-600 border-blue-600 text-white shadow-lg scale-105' 
              : 'bg-slate-50 border-slate-100 text-slate-400 hover:border-blue-200 hover:text-blue-500'
          }`}
        >
          {num}
        </button>
      ))}
    </div>
    <div className="flex justify-between text-[10px] text-slate-300 font-black uppercase tracking-widest px-1">
      <span>极低 / 不满意</span>
      <span className="opacity-0 md:opacity-100">一般</span>
      <span>极高 / 满意</span>
    </div>
  </div>
);

const App: React.FC = () => {
  // 随机化 32 个试次
  const shuffledTrials = useMemo(() => [...TRIALS].sort(() => Math.random() - 0.5), []);
  
  const [trialIndex, setTrialIndex] = useState(0);
  const [stage, setStage] = useState<Stage>(Stage.PARTICIPANT_INFO);
  
  const currentTrial: TrialConfig = shuffledTrials[trialIndex];
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [finalChoice, setFinalChoice] = useState<Product | null>(null);
  const [viewedProductIds, setViewedProductIds] = useState<string[]>([]);

  // 1. 受试者基本信息 - 修正输入逻辑
  const [participant, setParticipant] = useState<ParticipantInfo>({
    id: '', runNumber: '', gender: '', age: ''
  });

  // 实验行为指标
  const [startTime, setStartTime] = useState<number>(0);
  const [backtrackCount, setBacktrackCount] = useState<number>(0);
  const [filterClicks, setFilterClicks] = useState<number>(0);
  const [allResults, setAllResults] = useState<TrialResult[]>([]);
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  // 2. 问卷数据
  const [survey, setSurvey] = useState<SurveyData>({
    importance: 0, skillLevel: 0, timeSpent: '', satisfaction: 0, efficiency: 0, trust: 0
  });

  // 处理纯数字输入的辅助函数，彻底解决 1 变 0 的偏移 Bug
  const handleNumericInput = (field: keyof ParticipantInfo, val: string) => {
    const sanitized = val.replace(/[^\d]/g, '');
    const finalVal = sanitized === '' ? '' : parseInt(sanitized, 10).toString();
    setParticipant(prev => ({ ...prev, [field]: finalVal }));
  };

  const startExperiment = () => {
    if (participant.id && participant.runNumber && participant.gender && participant.age) {
      setStage(Stage.INTRO);
    }
  };

  const startTrial = () => {
    setStartTime(Date.now());
    setViewedProductIds([]);
    setBacktrackCount(0);
    setFilterClicks(0);
    setStage(Stage.LEVEL1);
  };

  const selectProduct = (p: Product) => {
    setSelectedProduct(p);
    if (!viewedProductIds.includes(p.id)) {
      setViewedProductIds(prev => [...prev, p.id]);
    }
    setActiveFilters([]); 
    setStage(Stage.LEVEL2);
  };

  const backToLevel1 = () => {
    setBacktrackCount(prev => prev + 1);
    setStage(Stage.LEVEL1);
  };

  const toggleFilter = (filter: string) => {
    setFilterClicks(prev => prev + 1);
    setActiveFilters(prev => 
      prev.includes(filter) ? prev.filter(f => f !== filter) : [...prev, filter]
    );
  };

  const confirmChoice = (p: Product) => {
    if (viewedProductIds.length === currentTrial.products.length) {
      setFinalChoice(p);
      setStage(Stage.FINISH);
    }
  };

  const nextTrial = () => {
    const now = Date.now();
    const result: TrialResult = {
      Participant_ID: participant.id,
      Run_Number: participant.runNumber,
      Gender: participant.gender,
      Age: participant.age,
      Trial_ID: currentTrial.id,
      Trial_Type: currentTrial.type,
      Condition_N: currentTrial.objectCount,
      Condition_D: currentTrial.dimensionCount,
      Choice_Name: finalChoice?.name || '',
      Duration_Seconds: (now - startTime) / 1000,
      Backtrack_Count: backtrackCount,
      Filter_Clicks: filterClicks,
      Importance: survey.importance,
      Skill_Level: survey.skillLevel,
      Satisfaction: survey.satisfaction,
      Efficiency: survey.efficiency,
      Trust: survey.trust,
      Daily_Time_Spent: survey.timeSpent
    };
    
    const newResults = [...allResults, result];
    setAllResults(newResults);

    if (trialIndex < shuffledTrials.length - 1) {
      setTrialIndex(trialIndex + 1);
      setStage(Stage.INTRO);
      setFinalChoice(null);
      setSelectedProduct(null);
      setViewedProductIds([]);
      setActiveFilters([]);
      setSurvey({ importance: 0, skillLevel: 0, timeSpent: '', satisfaction: 0, efficiency: 0, trust: 0 });
    } else {
      setStage(Stage.EXPERIMENT_COMPLETE);
    }
  };

  const exportToCSV = () => {
    const headers = [
      'Participant_ID', 'Run_Number', 'Gender', 'Age', 'Trial_ID', 'Trial_Type', 
      'Condition_N', 'Condition_D', 'Choice_Name', 'Duration_Seconds', 
      'Backtrack_Count', 'Filter_Clicks', 'Importance', 'Skill_Level', 
      'Satisfaction', 'Efficiency', 'Trust', 'Daily_Time_Spent'
    ];

    const rows = allResults.map(r => [
      r.Participant_ID, r.Run_Number, r.Gender, r.Age, r.Trial_ID, r.Trial_Type,
      r.Condition_N, r.Condition_D, `"${r.Choice_Name}"`, r.Duration_Seconds.toFixed(2),
      r.Backtrack_Count, r.Filter_Clicks, r.Importance, r.Skill_Level,
      r.Satisfaction, r.Efficiency, r.Trust, r.Daily_Time_Spent
    ]);

    let csvContent = "\uFEFF"; 
    csvContent += headers.join(",") + "\n";
    rows.forEach(row => {
      csvContent += row.join(",") + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Result_${participant.id}_Run${participant.runNumber}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- UI Sections ---

  if (stage === Stage.PARTICIPANT_INFO) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-slate-800">
        <div className="max-w-md w-full bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-10 border border-white/50 space-y-8 animate-in">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl shadow-blue-100">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            </div>
            <h1 className="text-2xl font-black tracking-tight">实验信息登记</h1>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Participant Profile</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">被试 ID</label>
              <input 
                type="text" placeholder="例如: P01" className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl outline-none focus:bg-white focus:border-blue-500 transition-all font-bold"
                value={participant.id} onChange={e => setParticipant({...participant, id: e.target.value})} 
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">RUN 编号</label>
                <input 
                  type="text" inputMode="numeric" placeholder="1" className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl outline-none focus:bg-white focus:border-blue-500 transition-all font-bold"
                  value={participant.runNumber} 
                  onChange={e => handleNumericInput('runNumber', e.target.value)} 
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">年龄</label>
                <input 
                  type="text" inputMode="numeric" placeholder="25" className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl outline-none focus:bg-white focus:border-blue-500 transition-all font-bold"
                  value={participant.age} 
                  onChange={e => handleNumericInput('age', e.target.value)} 
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">性别</label>
              <div className="grid grid-cols-2 gap-3">
                {['男', '女'].map(g => (
                  <button
                    key={g}
                    onClick={() => setParticipant({...participant, gender: g as any})}
                    className={`py-4 rounded-2xl font-black transition-all border-2 ${participant.gender === g ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-slate-50 border-transparent text-slate-400 hover:bg-slate-100'}`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button 
            onClick={startExperiment} 
            disabled={!participant.id || !participant.runNumber || !participant.gender || !participant.age} 
            className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-blue-100 disabled:bg-slate-100 disabled:text-slate-300 disabled:shadow-none transition-all active:scale-95"
          >
            进入实验说明
          </button>
        </div>
      </div>
    );
  }

  if (stage === Stage.INTRO) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-white rounded-[2.5rem] shadow-2xl p-10 space-y-8 animate-in border border-slate-100">
          <div className="text-center space-y-2">
             <h2 className="text-2xl font-black text-slate-900 tracking-tight">决策任务 ({trialIndex + 1}/{shuffledTrials.length})</h2>
             <div className="h-1.5 w-12 bg-blue-600 mx-auto rounded-full"></div>
          </div>
          
          <div className="bg-blue-600 rounded-3xl p-8 text-white shadow-xl shadow-blue-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
            </div>
            <p className="text-xs font-black uppercase tracking-[0.2em] opacity-70 mb-2">指导语 / Instruction</p>
            <p className="text-xl font-bold leading-relaxed">
              请尽可能地代入真实生活情境。根据给出的具体条件，做出符合您日常生活的真实选择。
            </p>
          </div>

          <div className="bg-slate-50 rounded-3xl p-8 border border-slate-100">
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-3">当前购买情境：</p>
            <p className="text-slate-700 leading-relaxed text-lg font-medium italic">"{currentTrial.instruction}"</p>
          </div>

          <div className="flex items-center justify-center gap-2 text-orange-500">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            <p className="text-xs font-black">注意：您需要先看完全部选项的详情，才能进行最终决策。</p>
          </div>

          <button onClick={startTrial} className="w-full bg-slate-900 text-white py-6 rounded-[2rem] font-black text-xl shadow-2xl active:scale-95 transition-all hover:bg-slate-800">
            开始浏览商品
          </button>
        </div>
      </div>
    );
  }

  if (stage === Stage.LEVEL1) {
    return (
      <div className="min-h-screen bg-white p-4 pb-20 max-w-2xl mx-auto flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-md z-30 pb-4 border-b mb-6 pt-2">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-black text-slate-900 text-xl tracking-tight">备选列表</h2>
            <span className="text-[10px] bg-blue-600 text-white px-4 py-1.5 rounded-full font-black uppercase tracking-widest shadow-lg shadow-blue-100">
              进度 {viewedProductIds.length} / {currentTrial.products.length}
            </span>
          </div>
          <div className="bg-orange-50 border border-orange-100 p-5 rounded-3xl shadow-sm relative overflow-hidden">
            <div className="absolute -right-4 -top-4 opacity-5 text-orange-600">
               <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" /><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" /></svg>
            </div>
            <p className="text-[10px] text-orange-400 font-black uppercase tracking-[0.2em] mb-2 flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-orange-400 rounded-full animate-pulse"></span>
              任务目标备忘
            </p>
            <p className="text-base font-black text-orange-900 leading-snug">{currentTrial.reminder}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 flex-1 pb-10">
          {currentTrial.products.map(p => {
            const viewed = viewedProductIds.includes(p.id);
            return (
              <div 
                key={p.id} 
                onClick={() => selectProduct(p)} 
                className={`group flex gap-5 border-2 rounded-[2rem] p-5 transition-all cursor-pointer relative ${
                  viewed 
                    ? 'bg-slate-50 border-slate-50 opacity-50 grayscale' 
                    : 'bg-white border-slate-50 shadow-sm hover:border-blue-500 hover:shadow-xl hover:shadow-blue-50'
                }`}
              >
                {viewed && (
                  <div className="absolute top-0 right-0 bg-green-500 text-white text-[10px] font-black px-4 py-1.5 rounded-bl-2xl rounded-tr-[1.8rem] shadow-lg flex items-center gap-1">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                    已查看
                  </div>
                )}
                <img src={p.imageUrl} className="w-24 h-24 rounded-2xl object-cover bg-slate-50 shadow-inner group-hover:scale-105 transition-transform" />
                <div className="flex-1 flex flex-col justify-between py-1">
                  <div>
                    <h3 className="font-black text-lg text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1 font-medium">{p.summary}</p>
                  </div>
                  <div className="flex justify-between items-end">
                    <span className="text-red-500 font-black text-2xl tracking-tighter">¥{p.price}</span>
                    <span className="text-blue-600 text-xs font-black flex items-center gap-1 bg-blue-50 px-3 py-1.5 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      详情 <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" /></svg>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (stage === Stage.LEVEL2 && selectedProduct) {
    const isAllViewed = viewedProductIds.length === currentTrial.products.length;
    
    return (
      <div className="min-h-screen bg-white flex flex-col animate-in">
        <header className="p-5 border-b flex items-center gap-5 sticky top-0 bg-white/80 backdrop-blur-md z-40">
          <button onClick={backToLevel1} className="text-slate-400 p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl transition-all active:scale-90">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="font-black text-slate-900 text-xl truncate tracking-tight">{selectedProduct.name}</h2>
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">Product Detail Specification</p>
          </div>
          <span className="text-[10px] bg-blue-600 text-white px-4 py-2 rounded-xl font-black shadow-lg shadow-blue-100">
            {viewedProductIds.length} / {currentTrial.products.length}
          </span>
        </header>

        <div className="bg-orange-50 border-b border-orange-100 p-5 shadow-inner">
          <p className="text-[10px] text-orange-400 font-black uppercase tracking-[0.2em] mb-2 flex items-center gap-1">
             <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>
             任务目标备忘
          </p>
          <p className="text-base font-black text-orange-900 leading-snug">{currentTrial.reminder}</p>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8 pb-48">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-blue-600 rounded-full"></div>
              <h3 className="font-black text-lg tracking-tight">核心参数</h3>
            </div>
            <div className="bg-slate-50 rounded-[2rem] p-8 grid grid-cols-1 gap-4 border border-slate-100">
              {selectedProduct.attributes.map((attr, i) => (
                <div key={i} className="flex justify-between items-center text-sm border-b border-slate-200/50 pb-4 last:border-0 last:pb-0">
                  <span className="text-slate-400 font-black uppercase tracking-widest text-[10px]">{attr.label}</span>
                  <span className="font-black text-slate-800 text-lg">{attr.value}</span>
                </div>
              ))}
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-blue-600 rounded-full"></div>
              <h3 className="font-black text-lg tracking-tight">产品简介</h3>
            </div>
            <p className="text-base text-slate-600 leading-relaxed bg-slate-50 p-8 rounded-[2rem] border border-slate-100 font-medium italic">
              "{selectedProduct.summary}"
            </p>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-2xl border-t p-6 pb-12 z-50">
          <div className="max-w-md mx-auto flex flex-col gap-4">
            {!isAllViewed && (
              <div className="bg-orange-50 text-orange-600 p-4 rounded-2xl flex items-center justify-center gap-2 border border-orange-100 animate-pulse">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
                <p className="text-xs font-black">
                  还需查看剩余 {currentTrial.products.length - viewedProductIds.length} 个选项方可下单
                </p>
              </div>
            )}
            <button 
              onClick={() => confirmChoice(selectedProduct)} 
              disabled={!isAllViewed}
              className={`w-full py-6 rounded-[2rem] font-black text-xl shadow-2xl transition-all ${isAllViewed ? 'bg-red-600 text-white hover:bg-red-700 active:scale-95' : 'bg-slate-100 text-slate-300 cursor-not-allowed shadow-none'}`}
            >
              {isAllViewed ? `确认下单 (¥${selectedProduct.price})` : `请继续浏览其余选项`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === Stage.FINISH) {
    const isComplete = survey.importance > 0 && survey.skillLevel > 0 && survey.satisfaction > 0 && survey.efficiency > 0 && survey.trust > 0 && survey.timeSpent !== '';
    
    return (
      <div className="min-h-screen bg-slate-50 p-6 overflow-y-auto">
        <div className="max-w-xl mx-auto space-y-8 pb-20 pt-4 animate-in">
          <div className="text-center bg-white p-8 rounded-[2.5rem] shadow-xl border border-slate-100 relative overflow-hidden">
            <div className="absolute -left-4 -top-4 text-green-50 opacity-10">
               <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
            </div>
            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
               <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">本次决策任务已完成</h2>
            <p className="text-slate-400 text-xs font-black uppercase tracking-widest mt-2">已选购：<span className="text-blue-600">"{finalChoice?.name}"</span></p>
          </div>

          <div className="space-y-6">
            <div className="text-center">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">主观评价问卷 / Survey</span>
            </div>
            
            <LikertScale 
              label="1. 刚才这项决策任务对您来说有多重要？" 
              value={survey.importance} 
              onChange={val => setSurvey(s => ({...s, importance: val}))} 
            />
            <LikertScale 
              label="2. 您认为自己进行此类决策的熟练度如何？" 
              value={survey.skillLevel} 
              onChange={val => setSurvey(s => ({...s, skillLevel: val}))} 
            />
            <LikertScale 
              label="3. 您对刚才做出的最终选择感到满意吗？" 
              value={survey.satisfaction} 
              onChange={val => setSurvey(s => ({...s, satisfaction: val}))} 
            />
            <LikertScale 
              label="4. 您觉得刚才的对比/决策过程是否高效？" 
              value={survey.efficiency} 
              onChange={val => setSurvey(s => ({...s, efficiency: val}))} 
            />
            <LikertScale 
              label="5. 您对本次实验提供的信息信赖程度如何？" 
              value={survey.trust} 
              onChange={val => setSurvey(s => ({...s, trust: val}))} 
            />

            <div className="p-8 bg-white rounded-[2rem] shadow-sm border border-slate-100 space-y-4">
              <label className="block text-sm font-black text-slate-800 leading-tight">6. 日常生活中，做这类决定您通常耗时：</label>
              <div className="relative">
                <input 
                  type="text" 
                  inputMode="numeric"
                  className="w-full bg-slate-50 border-2 border-transparent rounded-[1.5rem] py-5 px-8 text-2xl font-black text-blue-600 focus:bg-white focus:border-blue-500 outline-none transition-all placeholder-slate-200" 
                  placeholder="0" 
                  value={survey.timeSpent} 
                  onChange={e => {
                    const val = e.target.value.replace(/[^\d]/g, '');
                    setSurvey(s => ({...s, timeSpent: val}));
                  }} 
                />
                <span className="absolute right-8 top-1/2 -translate-y-1/2 font-black text-slate-300 text-lg">分钟</span>
              </div>
            </div>

            <button 
              onClick={nextTrial} 
              disabled={!isComplete} 
              className="w-full py-6 rounded-[2rem] font-black text-xl shadow-2xl transition-all shadow-blue-100 bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:shadow-none active:scale-95"
            >
              {trialIndex < shuffledTrials.length - 1 ? "保存评价，下一场" : "完成全部实验并提交"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === Stage.EXPERIMENT_COMPLETE) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-8 text-center">
        <div className="w-24 h-24 bg-blue-600 rounded-[2rem] flex items-center justify-center mb-10 animate-bounce shadow-2xl shadow-blue-500/50">
           <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
        <h1 className="text-4xl font-black mb-4 tracking-tight">感谢参与！实验已全部完成</h1>
        <p className="text-slate-400 font-bold mb-12 max-w-sm mx-auto">数据已准备就绪，请点击下方按钮导出研究结果。</p>
        
        <div className="bg-slate-800/50 backdrop-blur-xl p-8 rounded-[2.5rem] border border-slate-700/50 mb-12 w-full max-w-sm text-left space-y-4 shadow-2xl">
          <p className="text-[10px] text-slate-500 uppercase font-black tracking-[0.3em] border-b border-slate-700 pb-3 mb-2 flex items-center gap-2">
            <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            被试档案 / Records
          </p>
          <div className="flex justify-between items-center text-sm font-bold">
            <span className="text-slate-500">被试 ID:</span>
            <span className="text-blue-400 font-mono text-lg">{participant.id}</span>
          </div>
          <div className="flex justify-between items-center text-sm font-bold">
            <span className="text-slate-500">RUN 编号:</span>
            <span className="text-blue-400 font-mono text-lg">{participant.runNumber}</span>
          </div>
          <div className="flex justify-between items-center text-sm font-bold">
            <span className="text-slate-500">基本信息:</span>
            <span className="text-slate-200">{participant.gender} / {participant.age}岁</span>
          </div>
        </div>

        <button onClick={exportToCSV} className="bg-green-500 hover:bg-green-400 text-white px-16 py-7 rounded-[2.5rem] font-black text-2xl shadow-2xl shadow-green-900/20 transition-all active:scale-95 flex items-center gap-4">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          导出 CSV 数据表
        </button>
      </div>
    );
  }

  return null;
};

export default App;
