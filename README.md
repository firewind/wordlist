# 单词表生成器

粘贴英文单词，生成按主题分表的 A4 单词表（图片和 PDF）。在 iPhone 上可以装到主屏幕，断网也能用。

打开：https://firewind.github.io/wordlist/

## 在 iPhone 上用

1. 用 Safari 打开上面的网址，点「分享」，选「添加到主屏幕」。
2. 粘贴单词，用逗号或换行隔开，点「生成单词表」。
3. 点「保存或打印 PDF」，或长按图片保存、转发。

微信里也能直接打开网址，长按图片保存。微信不能存 PDF，要转到 Safari。

不想按主题分表，就勾选「不分类」，单词按输入顺序排。

「纸上显示」选「只有中文」或「只有英文」，就得到听写纸：白底两栏，隐去的那种语言换成横线。顺序和单词表一致，切回「中英都有」就是答案。

想自己定中文，就写成 `leaf n. 树叶`。单词只在手机上处理，不会上传。

## 改代码

需要 Node.js，没有其他依赖。

- `src/dict.js`：自带的儿童词典，按主题排列，每条写成 `单词=词性.中文`
- `static/more.txt`：大词典，由 `tools/make_more_dict.py` 从 ECDICT 生成
- `npm test`：运行测试
- `npm run build`：生成 `docs/`，推送到 main 后网站自动更新

大词典数据来自 [ECDICT](https://github.com/skywind3000/ECDICT)，MIT 许可，见 `static/ECDICT-LICENSE.txt`。
