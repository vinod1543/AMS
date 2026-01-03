/**
 * AI Detection Badge Component
 * 
 * Displays AI percentage with color coding and tooltips.
 * Used throughout the application to show AI detection results.
 */

import React from 'react';

const AIDetectionBadge = ({ 
  aiPercentage, 
  aiConfidence, 
  category, 
  riskLevel, 
  showTooltip = true,
  size = 'md',
  className = ''
}) => {
  // Handle null/undefined values
  if (aiPercentage === null || aiPercentage === undefined) {
    return (
      <span className={`inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-500 rounded-full ${className}`}>
        Not Analyzed
      </span>
    );
  }

  // Determine color scheme based on AI percentage
  const getColorScheme = (percentage) => {
    if (percentage <= 25) {
      return {
        bg: 'bg-green-100',
        text: 'text-green-800',
        border: 'border-green-200',
        icon: '✓'
      };
    } else if (percentage <= 60) {
      return {
        bg: 'bg-yellow-100', 
        text: 'text-yellow-800',
        border: 'border-yellow-200',
        icon: '⚠'
      };
    } else {
      return {
        bg: 'bg-red-100',
        text: 'text-red-800', 
        border: 'border-red-200',
        icon: '⚠'
      };
    }
  };

  // Size configurations
  const getSizeClasses = (size) => {
    switch (size) {
      case 'sm':
        return 'px-2 py-0.5 text-xs';
      case 'lg':
        return 'px-3 py-2 text-sm';
      default:
        return 'px-2.5 py-1 text-xs';
    }
  };

  const colorScheme = getColorScheme(aiPercentage);
  const sizeClasses = getSizeClasses(size);

  // Format percentage display
  const displayPercentage = Math.round(aiPercentage);
  const isHighRisk = aiPercentage > 70;

  // Tooltip content
  const tooltipContent = aiConfidence ? (
    <div className="text-left">
      <div className="font-semibold">AI Detection Results</div>
      <div className="mt-1 space-y-1 text-sm">
        <div>AI Percentage: {aiPercentage.toFixed(1)}%</div>
        <div>Confidence: {(aiConfidence * 100).toFixed(1)}%</div>
        {category && <div>Category: {category.replace('_', ' ')}</div>}
        {riskLevel && <div>Risk Level: {riskLevel}</div>}
      </div>
      <div className="mt-2 text-xs text-gray-300">
        {aiPercentage <= 25 && "Low likelihood of AI-generated content"}
        {aiPercentage > 25 && aiPercentage <= 60 && "Moderate likelihood of AI-generated content"}
        {aiPercentage > 60 && "High likelihood of AI-generated content"}
      </div>
    </div>
  ) : null;

  const badge = (
    <span 
      className={`inline-flex items-center ${sizeClasses} font-medium rounded-full border ${colorScheme.bg} ${colorScheme.text} ${colorScheme.border} ${className}`}
      title={showTooltip && !tooltipContent ? `AI: ${displayPercentage}% (Confidence: ${aiConfidence ? (aiConfidence * 100).toFixed(1) : 'N/A'}%)` : undefined}
    >
      <span className="mr-1" aria-hidden="true">
        {colorScheme.icon}
      </span>
      AI: {displayPercentage}%
      {isHighRisk && (
        <span className="ml-1 text-xs" title="Flagged for review">
          🚩
        </span>
      )}
    </span>
  );

  // If we have detailed tooltip content, wrap in a tooltip component
  if (showTooltip && tooltipContent) {
    return (
      <div className="relative group">
        {badge}
        <div className="absolute z-10 hidden mb-2 transform -translate-x-1/2 bottom-full left-1/2 group-hover:block">
          <div className="max-w-xs p-3 text-white bg-gray-900 rounded-lg shadow-lg whitespace-nowrap">
            {tooltipContent}
            <div className="absolute transform -translate-x-1/2 border-4 border-transparent top-full left-1/2 border-t-gray-900"></div>
          </div>
        </div>
      </div>
    );
  }

  return badge;
};

export default AIDetectionBadge;