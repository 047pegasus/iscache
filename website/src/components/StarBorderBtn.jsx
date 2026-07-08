export default function StarBorderBtn({ children, onClick, className = '' }) {
  return (
    <button
      onClick={onClick}
      className={`star-border-wrap cursor-pointer bg-transparent border-0 p-0 ${className}`}
    >
      <div className="star-border-track" />
      <div className="relative z-10 flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-brand rounded-[7px] bg-brand/5 hover:bg-brand/10 transition-colors">
        {children}
      </div>
    </button>
  )
}
