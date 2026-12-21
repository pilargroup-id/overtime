import CreateButton from '../CreateButton.jsx'
import { XClose } from '../../template/TemplateIcons.jsx'

function ButtonReject({
  className = '',
  title = 'Reject',
  showLabel = false,
  label = 'Reject',
  // eslint-disable-next-line no-unused-vars
  icon,
  ...buttonProps
}) {
  return (
    <CreateButton
      {...buttonProps}
      variant="bareIcon"
      type="button"
      tone="danger"
      className={[
        'approval-overtime-action-button',
        'approval-overtime-action-button--reject',
        'user-permission-action-button',
        'parent-action-button',
        showLabel ? 'approval-overtime-action-button--with-label' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={buttonProps['aria-label'] ?? title}
      title={title}
    >
      <XClose size={showLabel ? 18 : 24} aria-hidden="true" />
      {showLabel ? <span>{label}</span> : null}
    </CreateButton>
  )
}

export default ButtonReject
