function BackgroundMain() {
  return <div aria-hidden="true" className="background-main" style={styles.root} />
}

const styles = {
  root: {
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: 0,
    background:
      'linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(238, 243, 249, 1) 100%)',
  },
}

export default BackgroundMain
