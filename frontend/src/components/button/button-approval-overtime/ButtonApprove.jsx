import CreateButton from '../CreateButton.jsx'
import { Check } from '../../template/TemplateIcons.jsx'

function ButtonApprove({
  className = '',
  title = 'Approve',
  showLabel = false,
  label = 'Approve',
  // eslint-disable-next-line no-unused-vars
  icon,
  ...buttonProps
}) {
  return (
    <CreateButton
      {...buttonProps}
      variant="bareIcon"
      type="button"
      className={[
        'approval-overtime-action-button',
        'approval-overtime-action-button--approve',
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
      <Check size={showLabel ? 18 : 24} aria-hidden="true" />
      {showLabel ? <span>{label}</span> : null}
    </CreateButton>
  )
}

export default ButtonApprove
