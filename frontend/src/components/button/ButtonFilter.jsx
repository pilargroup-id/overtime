import { Filter } from '../template/TemplateIcons.jsx'

function ButtonFilter({
  className = '',
  children = 'Filter',
  activeCount = 0,
  isOpen = false,
  iconSize = 18,
  onClick,
}) {
  return (
    <button
      type="button"
      className={['users-table-card__action filter-button', className].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
    >
      <Filter size={iconSize} aria-hidden="true" />
      <span>{children}</span>
      {activeCount > 0 ? (
        <span className="filter-button__badge" aria-label={`${activeCount} filter aktif`}>
          {activeCount}
        </span>
      ) : null}
    </button>
  )
}

export default ButtonFilter
