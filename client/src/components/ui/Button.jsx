// Simple Button component using Tailwind CSS

export const Button = ({ children, variant = "primary", size = "md", className = "", disabled = false, ...props }) => {
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-700 text-white border-transparent",
    secondary: "bg-gray-600 hover:bg-gray-700 text-white border-transparent", 
    outline: "bg-white hover:bg-gray-50 text-gray-700 border-gray-300",
    ghost: "bg-transparent hover:bg-gray-100 text-gray-700 border-transparent",
    destructive: "bg-red-600 hover:bg-red-700 text-white border-transparent"
  };

  const sizes = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-sm", 
    lg: "px-6 py-3 text-base"
  };

  const disabledClasses = disabled 
    ? "opacity-50 cursor-not-allowed" 
    : "";

  return (
    <button
      className={`inline-flex items-center justify-center rounded-md border font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${variants[variant]} ${sizes[size]} ${disabledClasses} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};