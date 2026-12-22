import { Edit03 } from '../layoute/TemplateIcons.jsx'

function ButtonEdit({
  label = 'Edit',
  icon: Icon = Edit03,
  size = 16,
  showLabel = false,
  className = '',
  type = 'button',
  ...buttonProps
}) {
  const buttonClassName = [
    ...(showLabel
      ? [
          'approval-overtime-action-button',
          'approval-overtime-action-button--edit',
          'approval-overtime-action-button--with-label',
        ]
      : ['users-table__icon-button', 'users-table__icon-button--pagination-card']),
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      type={type}
      className={buttonClassName}
      aria-label={label}
      title={label}
      {...buttonProps}
    >
      <Icon size={showLabel ? 18 : size} aria-hidden="true" />
      {showLabel ? <span>{label}</span> : null}
    </button>
  )
}

export default ButtonEdit
