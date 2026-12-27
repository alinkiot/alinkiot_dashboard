// 仅在进入描述编辑模式时动态加载（单独 chunk），不进入 app/vendor 主包
import { mavonEditor } from 'mavon-editor';
import 'mavon-editor/dist/css/index.css';

export default mavonEditor;
