<template>
  <div class="app-container agent-page">
    <div class="agent-page-head">
      <div class="agent-head-text">
        <h2>{{ title }}</h2>
        <p>{{ subtitle }}</p>
      </div>
      <span :class="['agent-risk', 'risk-' + risk]">
        <i class="el-icon-warning-outline" />
        {{ riskText }}
      </span>
    </div>

    <div class="agent-workbench">
      <section class="agent-main">
        <ol class="agent-steps">
          <li
            v-for="(step, index) in steps"
            :key="step"
            :class="{ active: current === index + 1, done: current > index + 1 }"
          >
            <span class="step-num">
              <i v-if="current > index + 1" class="el-icon-check" />
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="step-label">{{ step }}</span>
          </li>
        </ol>

        <div class="agent-step-body">
          <slot />
        </div>

        <div class="agent-foot">
          <span class="foot-info">{{ footInfo }}</span>
          <div class="foot-actions">
            <el-button size="mini" :disabled="current <= 1" @click="$emit('prev')">上一步</el-button>
            <el-button
              size="mini"
              :type="current === steps.length ? finishType : 'primary'"
              :icon="current === steps.length ? finishIcon : ''"
              :disabled="current === steps.length && finishDisabled"
              @click="$emit('next')"
            >
              {{ current === steps.length ? finishText : '下一步' }}
            </el-button>
          </div>
        </div>
      </section>

      <div class="agent-aside">
        <section class="aside-block">
          <h3 class="aside-title">安全须知</h3>
          <ul class="aside-list">
            <li v-for="tip in riskTips" :key="tip">{{ tip }}</li>
          </ul>
          <div v-if="riskNotice" class="aside-notice" :class="{ crit: risk === 'crit' }">
            {{ riskNotice }}
          </div>
        </section>
        <section class="aside-block">
          <h3 class="aside-title">接入说明</h3>
          <ul class="aside-list">
            <li v-for="tip in helpTips" :key="tip">{{ tip }}</li>
          </ul>
          <slot name="aside-bottom" />
        </section>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'AgentAccessWizard',
  props: {
    finishText: {
      type: String,
      default: '完成'
    },
    finishType: {
      type: String,
      default: 'primary'
    },
    finishIcon: {
      type: String,
      default: ''
    },
    finishDisabled: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      required: true
    },
    subtitle: {
      type: String,
      default: ''
    },
    risk: {
      type: String,
      default: 'mid'
    },
    steps: {
      type: Array,
      required: true
    },
    current: {
      type: Number,
      default: 1
    },
    footInfo: {
      type: String,
      default: ''
    },
    riskTips: {
      type: Array,
      default: () => []
    },
    helpTips: {
      type: Array,
      default: () => []
    },
    riskNotice: {
      type: String,
      default: ''
    }
  },
  computed: {
    riskText() {
      const map = {
        mid: '中风险 · 含应用密钥',
        high: '高风险 · 可下发控制指令',
        crit: '极高风险 · 任意代码执行'
      }
      return map[this.risk] || map.mid
    }
  }
}
</script>

<style lang="scss" scoped>
.agent-page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
}
.agent-head-text h2 {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
  color: var(--ui-text-primary);
}
.agent-head-text p {
  margin: 0;
  font-size: 13px;
  color: var(--ui-text-secondary);
}
.agent-risk {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.risk-mid {
  background: var(--ui-warning-bg);
  color: var(--ui-warning-text);
}
.risk-high {
  background: var(--ui-danger-bg);
  color: var(--ui-danger-text);
}
.risk-crit {
  background: #ff3b30;
  color: #fff;
}
.agent-workbench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 288px;
  gap: 24px;
  align-items: start;
}
.agent-main {
  min-width: 0;
  border: 1px solid var(--ui-border);
  border-radius: 12px;
}
.agent-steps {
  display: flex;
  list-style: none;
  margin: 0;
  padding: 16px 20px;
  border-bottom: 1px solid var(--ui-border);
  overflow-x: auto;
}
.agent-steps li {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: max-content;
  font-size: 12px;
  color: var(--ui-text-tertiary);
}
.agent-steps li::after {
  content: '';
  height: 1px;
  flex: 1;
  margin: 0 12px;
  min-width: 12px;
  background: var(--ui-border);
}
.agent-steps li:last-child::after {
  display: none;
}
.step-num {
  width: 24px;
  height: 24px;
  flex: none;
  border-radius: 50%;
  border: 1px solid var(--ui-border);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 500;
}
.agent-steps li.active {
  color: var(--current-color, #0071e3);
  font-weight: 500;
}
.agent-steps li.active .step-num {
  background: var(--current-color, #0071e3);
  border-color: var(--current-color, #0071e3);
  color: #fff;
}
.agent-steps li.done {
  color: var(--ui-text-secondary);
}
.agent-steps li.done .step-num {
  background: var(--ui-success-bg);
  border-color: transparent;
  color: var(--ui-success-text);
}
.agent-step-body {
  padding: 24px 20px;
}
.agent-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--ui-border);
}
.foot-info {
  font-size: 12px;
  color: var(--ui-text-tertiary);
}
.foot-actions {
  display: flex;
  gap: 8px;
}
.agent-aside {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
  padding-left: 24px;
  border-left: 1px solid var(--ui-border);
}
.aside-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--ui-text-primary);
}
.aside-list {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 20px;
  color: var(--ui-text-secondary);
}
.aside-list li {
  margin-bottom: 8px;
}
.aside-notice {
  margin-top: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--ui-surface-2);
  font-size: 12px;
  line-height: 20px;
  color: var(--ui-text-secondary);
}
.aside-notice.crit {
  background: var(--ui-danger-bg);
  color: var(--ui-danger-text);
}
@media (max-width: 1100px) {
  .agent-workbench {
    grid-template-columns: 1fr;
  }
  .agent-aside {
    padding-left: 0;
    padding-top: 24px;
    border-left: 0;
    border-top: 1px solid var(--ui-border);
  }
}
@media (max-width: 760px) {
  .step-label {
    display: none;
  }
}
</style>
