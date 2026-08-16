import { useState, useEffect } from 'react';
import { Target } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDisasterStore } from '../../store/useDisasterStore';

export default function TargetLock({ onTargetChanged }) {
  const storeTarget = useDisasterStore(state => state.activeTarget);
  const [targetInput, setTargetInput] = useState(storeTarget || '');

  useEffect(() => {
    setTargetInput(storeTarget || '');
  }, [storeTarget]);

  useEffect(() => {
    fetch('/api/target-location')
      .then(async r => {
        if (!r.ok) return null;
        try { return await r.json(); } catch { return null; }
      })
      .then(d => {
        if (d && d.targetLocation) {
          setTargetInput(d.targetLocation);
          useDisasterStore.getState().setActiveTarget(d.targetLocation);
        }
      }).catch(() => { /* ignore dev server proxy boot errors */ });
  }, []);

  const handleSetTarget = async () => {
    try {
      await fetch('/api/target-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: targetInput })
      });
      useDisasterStore.getState().setActiveTarget(targetInput);
      toast.success(targetInput ? `Target Locked: ${targetInput}` : 'Target Removed: Returning to Global');
      if (onTargetChanged) {
        onTargetChanged(targetInput);
      }
    } catch (e) {
      toast.error('Failed to set target');
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex bg-[#0F172A] border border-white/10 rounded-lg overflow-hidden shadow-inner">
        <div className="flex items-center pl-3 text-red-500">
          <Target size={16} />
        </div>
        <input 
          type="text" 
          placeholder="Set Global Target (e.g., India)" 
          value={targetInput}
          onChange={e => setTargetInput(e.target.value)}
          className="bg-transparent text-white px-3 py-1.5 text-sm outline-none w-48 md:w-64 placeholder-white/30"
        />
      </div>
      <button onClick={handleSetTarget} className="bg-red-600 hover:bg-red-500 text-white px-4 py-1.5 rounded-lg text-sm font-bold shadow-md whitespace-nowrap transition-colors">
        Lock Target
      </button>
    </div>
  );
}
