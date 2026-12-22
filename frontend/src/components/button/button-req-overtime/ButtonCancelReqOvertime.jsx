import { XClose } from '../../template/TemplateIcons.jsx'

function ButtonCancelReqOvertime({
  label = 'Cancel request',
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
          'approval-overtime-action-button--reject',
          'approval-overtime-action-button--with-label',
        ]
      : [
          'users-table__icon-button',
          'users-table__icon-button--pagination-card',
          'users-table__icon-button--danger',
        ]),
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
      <XClose size={showLabel ? 18 : size} aria-hidden="true" />
      {showLabel ? <span>{label}</span> : null}
    </button>
  )
}

export default ButtonCancelReqOvertime
