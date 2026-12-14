const MOBILE_BREAKPOINT = 768

export default {
  mounted() {
    this._layoutResizeHandler = this.updateDevice.bind(this)
    window.addEventListener('resize', this._layoutResizeHandler, { passive: true })
    this.updateDevice()
  },
  beforeDestroy() {
    if (this._layoutResizeHandler) {
      window.removeEventListener('resize', this._layoutResizeHandler)
      this._layoutResizeHandler = null
    }
  },
  methods: {
    updateDevice() {
      const nextDevice = window.innerWidth <= MOBILE_BREAKPOINT ? 'mobile' : 'desktop'
      const currentDevice = this.$store.state.app.device
      if (nextDevice === currentDevice) return

      this.$store.dispatch('app/toggleDevice', nextDevice)
      // 首次进入或从桌面切到手机时收起菜单，手机端通过抽屉按钮打开。
      if (nextDevice === 'mobile') {
        this.$store.dispatch('app/closeSideBar', { withoutAnimation: true })
      }
    }
  }
}
