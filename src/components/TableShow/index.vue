<template>
  <div class="table-show">
    <div class="table-show__header" v-if="buttons.length > 0 || title">
      <span class="table-show__title" v-if="title">{{ title }}</span>
      <div class="table-show__actions">
        <template v-for="btn in buttons">
          <!-- 指定了 type（如 danger）的按钮：和普通按钮同样是文字样式，只换颜色，不抢主操作 -->
          <el-button
            v-if="btn.type"
            :key="btn.key"
            type="text"
            :icon="btn.icon"
            :loading="!!btn.loading"
            :class="'table-show__btn--' + btn.type"
            @click="doClick(btn)">{{ btn.title }}</el-button>
          <el-button
            v-else
            :key="btn.key"
            type="text"
            :class="btn.icon" @click="doClick(btn)">{{ btn.title }}</el-button>
        </template>
      </div>
    </div>
    <div v-if="columns.length > 0" class="table-show__body">
      <div class="table-show__item" v-for="column in columns" :key="column.key">
        <span class="table-show__label">{{ column.title }}</span>
        <span class="table-show__value">
          <template v-if="column.type === 'map'">
            <MapSelector
              :ref="'map_' + column.key"
              :name="column.key"
              :hide-empty-action="!!column.hideEmptyAction"
              :location="getValue(column)" :lat="getLngLat('lat', column)"
              :lng="getLngLat('lng', column)"
              @selectDone="selectMapDone"
            />
          </template>
          <template v-else-if="column.type === 'dict'">
            <dict-tag
              :options="column.options"
              :value="getValue(column)"
              :show-label="!!column.showLabel"
              :show-tooltip="!column.showLabel"
            />
            <el-button
              v-if="column.tip"
              type="text"
              icon="el-icon-setting"
              class="table-show__tip-btn"
              @click="onTipClick(column)"/>
          </template>
          <template v-else-if="checkEmpty(column)">--</template>
          <template v-else>
            <template v-if="column.type === 'href'">
              <el-link type="primary" :underline="true" :href="getValue(column)" target="_blank">访问</el-link>
            </template>
            <template v-else-if="column.type === 'image'">
              <ImagePreview style="width: 20px;" :src="getValue(column)"/>
            </template>
            <template v-else-if="column.type === 'secret'">
              <span class="table-show__secret">******</span>
              <el-popover
                placement="bottom"
                :title="column.title + ':'"
                width="200"
                trigger="click"
                :content="getValue(column)">
                <el-button slot="reference" type="text" icon="el-icon-view"/>
              </el-popover>
            </template>
            <el-tooltip v-else :content="String(getValue(column))" placement="top" :open-delay="300">
              <span class="table-show__text">{{ getValue(column) }}</span>
            </el-tooltip>
          </template>
          <el-button v-if="column.click"
                     type="text"
                     @click="doClick(column)"
                     :icon="column.click.icon" circle>
            <template v-if="column.click.title">
              {{ column.click.title }}
            </template>
          </el-button>
          <el-button v-if="column.clickExtra"
                     type="text"
                     :title="column.clickExtra.title"
                     @click="doClick(column.clickExtra)"
                     :icon="column.clickExtra.icon" circle />
        </span>
      </div>
    </div>
    <el-empty :description="'暂无' + title" v-else/>
  </div>
</template>

<script>
import dayjs from "dayjs";
import ImagePreview from "@/components/ImagePreview/index.vue";
import MapSelector from "@/components/MapSelector/index.vue";

export default {
  components: {
    MapSelector,
    ImagePreview
  },
  props: {
    title: {
      type: String,
      default: undefined
    },
    columns: {
      type: Array,
      default: () => []
    },
    item: {
      type: Object,
      default: () => ({})
    },
    buttons: {
      type: Array,
      default: () => []
    }
  },
  methods: {
    checkEmpty(column) {
      const value = this.getValue(column);
      return value === null || value === undefined || value === '';
    },
    doClick(column) {
      this.$emit('click', column);
    },
    // 设置图标点击：交给父组件处理
    onTipClick(column) {
      this.$emit('tip-click', column);
    },
    selectMapDone(data) {
      const name = data.name;
      const arr = this.columns.filter(item => item.key === name);
      if (arr.length > 0) {
        this.$emit('selectMapDone', arr[0], data);
      }
    },
    getLngLat(key, column) {
      return this.item[column[key]];
    },
    getValue(column) {
      const key = column.key;
      const format = column.format;
      let value = this.item[key];
      if (column.type === 'relation') {
        const field = column.on;
        let other = this.item[field];
        if (format) {
          return format(key, { field: other, key: value });
        } else {
          if (!other && !value) return undefined;
          other = other ? other : '--';
          value = value ? value : '--';
          return [value, other].join(",");
        }
      } else if (column.type === 'datetime') {
        if (value) {
          return dayjs(value * 1000).format('YYYY-MM-DD HH:mm:ss');
        }
        return undefined;
      } else {
        if (format) {
          return format(key, value);
        }
        return value;
      }
    }
  }
};
</script>

<style lang="scss" scoped>
.table-show {
  margin-bottom: 20px;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  &__title {
    font-size: 15px;
    font-weight: 500;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;

    // flex gap 已经留了间距，去掉 Element 相邻按钮的默认左外边距
    .el-button + .el-button {
      margin-left: 0;
    }
  }

  &__btn--danger {
    color: #86868b;

    &:hover,
    &:focus {
      color: #ff3b30;
    }
  }

  &__body {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 0;
  }

  &__item {
    display: flex;
    align-items: center;
    padding: 10px 12px;
    border-radius: 6px;
    min-height: 40px;
    min-width: 0;

    &:hover {
      background: rgba(0, 0, 0, 0.025);
    }
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: #86868b;
    min-width: 72px;
    flex-shrink: 0;
  }

  &__value {
    flex: 1;
    font-size: 14px;
    // flex 子项默认不会收缩到内容以下，需要 min-width: 0 才能让内部文字省略
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  // 内容过长时单行省略，完整内容由 tooltip 显示
  &__text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__secret {
    letter-spacing: 2px;
    margin-right: 4px;
  }

  &__tip-btn {
    padding: 0;
    font-size: 14px;
    color: #86868b;
  }
}
</style>

<style lang="scss">
.theme-dark,
.theme-dark-blue,
.theme-green {
  .table-show__item:hover {
    background: rgba(255, 255, 255, 0.04);
  }
  .table-show__label {
    color: rgba(255, 255, 255, 0.45);
  }
}
</style>
