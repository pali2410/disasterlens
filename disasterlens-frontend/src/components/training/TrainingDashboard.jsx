import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, Activity, Database, Cpu, Layers, HardDrive, CheckCircle } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

import { Link } from 'react-router-dom';
import { isDemo } from '../../config/demoMode';

export default function TrainingDashboard() {
  const [logs, setLogs] = useState([]);
  const [isTraining, setIsTraining] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [activeStage, setActiveStage] = useState(0);
  const logsEndRef = useRef(null);
  const demoTimer = useRef(null);

  useEffect(() => () => clearInterval(demoTimer.current), []);

  useEffect(() => {
    // Scroll to bottom of logs
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  useEffect(() => {
    if (isDemo) return;
    const eventSource = new EventSource('http://127.0.0.1:3005/api/training/stream');
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.log) {
          setLogs(prev => [...prev, data.log].slice(-1000));
          
          if (!isTraining) setIsTraining(true);

          // Attempt to parse loss metrics from standard HF Trainer logs or Soup logs
          // Example: {"loss": 1.45, "learning_rate": 2e-5, "epoch": 0.1}
          // Or text: loss: 1.45, epoch: 0.1
          const lossMatch = data.log.match(/loss['":\s]+([0-9.]+)/i);
          const epochMatch = data.log.match(/epoch['":\s]+([0-9.]+)/i);
          
          if (lossMatch) {
            setChartData(prev => {
              const newData = [...prev, {
                step: prev.length + 1,
                loss: parseFloat(lossMatch[1]),
                epoch: epochMatch ? parseFloat(epochMatch[1]) : null
              }];
              return newData.slice(-50); // Keep last 50 data points
            });
            // Update active stage to training
            setActiveStage(3);
          } else if (data.log.toLowerCase().includes('tokeniz')) {
            setActiveStage(1);
          } else if (data.log.toLowerCase().includes('layer')) {
            setActiveStage(2);
          } else if (data.log.toLowerCase().includes('saved') || data.log.toLowerCase().includes('completed')) {
            setActiveStage(4);
            setIsTraining(false);
          }
        }
      } catch (e) {}
    };

    return () => eventSource.close();
  }, [isTraining]);

  const startTraining = async () => {
    if (isDemo) {
      const losses = [1.45, 1.23, 1.04, 0.9, 0.79, 0.72];
      let step = 0;
      setIsTraining(true);
      setActiveStage(0);
      setChartData([]);
      setLogs(['[DEMO] Preparing sample training metrics.']);
      demoTimer.current = setInterval(() => {
        step += 1;
        if (step > losses.length + 2) {
          clearInterval(demoTimer.current);
          setLogs(previous => [...previous, '[DEMO] Sample run completed.']);
          setActiveStage(4);
          setIsTraining(false);
        } else if (step <= 2) {
          const message = step === 1 ? 'Tokenization example' : 'Layer setup example';
          setLogs(previous => [...previous, `[DEMO] ${message}.`]);
          setActiveStage(step);
        } else {
          const point = { step: step - 2, loss: losses[step - 3], epoch: (step - 2) / losses.length };
          setActiveStage(3);
          setChartData(previous => [...previous, point]);
          setLogs(previous => [...previous, `[DEMO] Step ${point.step}, loss: ${point.loss}`]);
        }
      }, 650);
      return;
    }
    try {
      const res = await fetch('http://127.0.0.1:3005/api/training/start', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setIsTraining(true);
        setLogs(prev => [...prev, '[SYSTEM] Initiating Soup Training Pipeline...']);
        setActiveStage(0);
        setChartData([]);
      } else {
        alert(data.error || 'Failed to start');
      }
    } catch (e) {
      alert('Error connecting to backend: ' + e.message);
    }
  };

  const stages = [
    { id: 0, name: 'Data Prep', icon: Database, desc: 'Parsing dataset.jsonl (263 pairs)' },
    { id: 1, name: 'Tokenization', icon: Cpu, desc: 'ChatML Formatting' },
    { id: 2, name: 'Layer Streaming', icon: Layers, desc: 'Optimizing VRAM' },
    { id: 3, name: 'Fine-Tuning', icon: Activity, desc: 'Updating LoRA Adapters' },
    { id: 4, name: 'Export', icon: HardDrive, desc: 'disaster-intelligence-model' }
  ];

  return (
    <div className="p-6 h-screen flex flex-col bg-[#0a0a0a] text-white overflow-hidden">
      
      {/* Header */}
      <div className="flex justify-between items-start mb-8">
        <div>
          <div className="mb-4">
            <Link to="/" className="text-sm text-gray-400 hover:text-white flex items-center gap-1 w-fit transition-colors">
              ← Back to Global Dashboard
            </Link>
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
            AI Fine-Tuning Pipeline
          </h1>
          <p className="text-gray-400 mt-1">{isDemo ? 'Playback of sample training metrics.' : 'Live visualization of the Soup training loop.'}</p>
        </div>
        <button
          onClick={startTraining}
          disabled={isTraining}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-all ${
            isTraining 
              ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
              : 'bg-indigo-600 hover:bg-indigo-500 shadow-[0_0_20px_rgba(79,70,229,0.4)]'
          }`}
        >
          {isTraining ? <Activity className="animate-spin" size={20} /> : <Play size={20} />}
          {isDemo ? (isTraining ? 'Playing Sample Run…' : 'Play Sample Run') : (isTraining ? 'Training in Progress...' : 'Start Training Run')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
        
        {/* Left Column: Architecture Tree & Logs */}
        <div className="col-span-1 flex flex-col gap-6">
          
          {/* Architecture Tree */}
          <div className="bg-[#111111] border border-gray-800 rounded-xl p-5 flex-1 shadow-xl">
            <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <Layers size={20} className="text-indigo-400" /> Pipeline Architecture
            </h2>
            
            <div className="flex flex-col gap-2 relative">
              {/* Connecting Line */}
              <div className="absolute left-[23px] top-8 bottom-8 w-0.5 bg-gray-800 z-0"></div>

              {stages.map((stage, i) => {
                const Icon = stage.icon;
                const isActive = activeStage === stage.id && isTraining;
                const isPast = activeStage > stage.id;
                
                return (
                  <div key={stage.id} className="relative z-10 flex items-start gap-4 p-3 rounded-lg bg-[#1a1a1a] border border-gray-800 transition-all duration-500"
                       style={{ borderColor: isActive ? '#4f46e5' : '#1f2937', boxShadow: isActive ? '0 0 15px rgba(79,70,229,0.2)' : 'none' }}>
                    
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors duration-500
                      ${isActive ? 'bg-indigo-900/50 border-indigo-500 text-indigo-400 animate-pulse' : 
                        isPast ? 'bg-green-900/30 border-green-600 text-green-500' : 
                        'bg-gray-900 border-gray-700 text-gray-500'}`}
                    >
                      {isPast ? <CheckCircle size={24} /> : <Icon size={24} />}
                    </div>
                    
                    <div className="pt-1">
                      <h3 className={`font-semibold ${isActive ? 'text-indigo-300' : isPast ? 'text-gray-300' : 'text-gray-500'}`}>
                        {stage.name}
                      </h3>
                      <p className="text-sm text-gray-500">{stage.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

        </div>

        {/* Right Column: Chart & Terminal */}
        <div className="col-span-2 flex flex-col gap-6 h-full">
          
          {/* Real-Time Loss Graph */}
          <div className="bg-[#111111] border border-gray-800 rounded-xl p-5 h-64 flex flex-col shadow-xl">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Activity size={20} className="text-indigo-400" /> Model Convergence (Loss)
            </h2>
            <div className="flex-1 w-full min-h-0">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                    <XAxis dataKey="step" stroke="#666" tick={{fill: '#666'}} />
                    <YAxis stroke="#666" tick={{fill: '#666'}} domain={['auto', 'auto']} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '8px' }}
                      itemStyle={{ color: '#818cf8' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="loss" 
                      stroke="#818cf8" 
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 6, fill: '#4f46e5', stroke: '#fff' }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-600 font-mono text-sm border border-dashed border-gray-800 rounded-lg">
                  Awaiting telemetry data...
                </div>
              )}
            </div>
          </div>

          {/* Terminal View */}
          <div className="bg-[#050505] border border-gray-800 rounded-xl flex flex-col flex-1 shadow-xl min-h-0 overflow-hidden">
            <div className="bg-[#1a1a1a] px-4 py-2 flex items-center gap-2 border-b border-gray-800">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500"></div>
                <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500"></div>
              </div>
              <span className="text-xs font-mono text-gray-500 ml-2">soup-cli output</span>
            </div>
            
            <div className="flex-1 p-4 font-mono text-xs overflow-y-auto" style={{ lineHeight: '1.6' }}>
              {logs.length === 0 ? (
                <div className="text-gray-600 italic">No training session active. Click Start to begin...</div>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className={`${
                    log.includes('error') || log.includes('Exception') ? 'text-red-400' :
                    log.includes('loss') ? 'text-indigo-300' : 
                    log.includes('SYSTEM') ? 'text-yellow-300' :
                    'text-gray-300'
                  } whitespace-pre-wrap`}>
                    {log}
                  </div>
                ))
              )}
              <div ref={logsEndRef} />
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
