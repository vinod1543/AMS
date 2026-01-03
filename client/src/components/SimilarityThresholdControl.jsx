/**
 * Similarity Threshold Control Component
 * 
 * Interactive control for adjusting handwriting similarity detection threshold
 * Features:
 * - Slider interface with visual feedback
 * - Preset threshold buttons
 * - Real-time preview of classification ranges
 * - Apply button to trigger re-analysis
 */

import React, { useState, useEffect } from 'react';

const SimilarityThresholdControl = ({ threshold, onChange, onApply }) => {
  const [localThreshold, setLocalThreshold] = useState(threshold);
  const [hasChanges, setHasChanges] = useState(false);
  
  // Preset threshold values
  const presets = [
    { value: 0.6, label: 'Lenient', description: 'Catches obvious similarities' },
    { value: 0.7, label: 'Moderate', description: 'Balanced detection' },
    { value: 0.8, label: 'Strict', description: 'High confidence matches' },
    { value: 0.9, label: 'Very Strict', description: 'Only clear matches' }
  ];
  
  /**
   * Handle threshold change
   */
  const handleThresholdChange = (newThreshold) => {
    setLocalThreshold(newThreshold);
    setHasChanges(newThreshold !== threshold);
  };
  
  /**
   * Apply threshold changes
   */
  const handleApply = () => {
    onChange(localThreshold);
    setHasChanges(false);
    if (onApply) {
      onApply();
    }
  };
  
  /**
   * Reset to current threshold
   */
  const handleReset = () => {
    setLocalThreshold(threshold);
    setHasChanges(false);
  };
  
  /**
   * Get classification for a given score
   */
  const getClassification = (score) => {
    if (score >= 0.9) return { label: 'Potential Match', color: 'text-red-600' };
    if (score >= 0.8) return { label: 'Highly Similar', color: 'text-orange-600' };
    if (score >= 0.6) return { label: 'Similar', color: 'text-yellow-600' };
    return { label: 'Unique', color: 'text-green-600' };
  };
  
  /**
   * Get threshold description
   */
  const getThresholdDescription = (value) => {
    if (value >= 0.9) return 'Only the most obvious matches will be flagged';
    if (value >= 0.8) return 'High confidence similarities will be flagged';
    if (value >= 0.7) return 'Moderate similarities will be flagged';
    if (value >= 0.6) return 'Most similarities will be flagged';
    return 'Even weak similarities will be flagged';
  };
  
  /**
   * Get slider track color based on value
   */
  const getSliderColor = (value) => {
    if (value >= 0.9) return 'bg-red-500';
    if (value >= 0.8) return 'bg-orange-500';
    if (value >= 0.7) return 'bg-yellow-500';
    return 'bg-green-500';
  };
  
  // Sync with external threshold changes
  useEffect(() => {
    setLocalThreshold(threshold);
    setHasChanges(false);
  }, [threshold]);
  
  return (
    <div className="bg-white p-4 rounded-lg border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-900">
          🎯 Similarity Threshold
        </h3>
        <div className="text-sm text-gray-600">
          Current: {(threshold * 100).toFixed(0)}%
        </div>
      </div>
      
      {/* Threshold Slider */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700">
            Detection Threshold: {(localThreshold * 100).toFixed(0)}%
          </label>
          <div className={`text-sm font-medium ${getClassification(localThreshold).color}`}>
            {getClassification(localThreshold).label}
          </div>
        </div>
        
        {/* Custom Slider */}
        <div className="relative">
          <input
            type="range"
            min="0.5"
            max="0.95"
            step="0.05"
            value={localThreshold}
            onChange={(e) => handleThresholdChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
          />
          
          {/* Slider Track Color */}
          <div
            className={`absolute top-0 h-2 rounded-lg pointer-events-none ${getSliderColor(localThreshold)}`}
            style={{ width: `${((localThreshold - 0.5) / 0.45) * 100}%` }}
          ></div>
          
          {/* Threshold Markers */}
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>50%</span>
            <span>60%</span>
            <span>70%</span>
            <span>80%</span>
            <span>90%</span>
            <span>95%</span>
          </div>
        </div>
        
        {/* Description */}
        <p className="text-sm text-gray-600 mt-2">
          {getThresholdDescription(localThreshold)}
        </p>
      </div>
      
      {/* Preset Buttons */}
      <div className="mb-4">
        <label className="text-sm font-medium text-gray-700 block mb-2">
          Quick Presets:
        </label>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {presets.map((preset) => (
            <button
              key={preset.value}
              onClick={() => handleThresholdChange(preset.value)}
              className={`p-2 text-sm rounded-md border transition-colors ${
                Math.abs(localThreshold - preset.value) < 0.01
                  ? 'bg-blue-100 border-blue-300 text-blue-800'
                  : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
              }`}
            >
              <div className="font-medium">{preset.label}</div>
              <div className="text-xs text-gray-500">{(preset.value * 100).toFixed(0)}%</div>
            </button>
          ))}
        </div>
      </div>
      
      {/* Classification Guide */}
      <div className="mb-4 p-3 bg-gray-50 rounded-md">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Classification Guide</h4>
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-green-600">• Unique (&lt;60%)</span>
            <span className="text-gray-500">No significant similarity</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-yellow-600">• Similar (60-80%)</span>
            <span className="text-gray-500">Noticeable similarities</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-orange-600">• Highly Similar (80-90%)</span>
            <span className="text-gray-500">Strong similarities</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-red-600">• Potential Match (&gt;90%)</span>
            <span className="text-gray-500">Very likely same author</span>
          </div>
        </div>
      </div>
      
      {/* Action Buttons */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-600">
          {hasChanges && (
            <span className="text-orange-600">
              ⚠️ Threshold changed - click Apply to update results
            </span>
          )}
        </div>
        
        <div className="flex space-x-2">
          {hasChanges && (
            <button
              onClick={handleReset}
              className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
            >
              Reset
            </button>
          )}
          
          <button
            onClick={handleApply}
            disabled={!hasChanges}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              hasChanges
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
          >
            {hasChanges ? 'Apply Changes' : 'Applied'}
          </button>
        </div>
      </div>
      
      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: #3B82F6;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
        
        .slider::-moz-range-thumb {
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: #3B82F6;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
      `}</style>
    </div>
  );
};

export default SimilarityThresholdControl;