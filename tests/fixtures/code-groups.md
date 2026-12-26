::: code-group labels=[code.js, code.py, code.html]

```js
export function greet(name) {
  return `Hello, ${name}!`;
}
```

```py
def greet(name):
    return f"Hello, {name}!"
```

```html
<p>Hello, world!</p>
```

:::

::: code-group labels=[:package: npm, :package: pnpm, :yarn: yarn]

```bash
npm create astro@latest
```

```bash
pnpm create astro@latest
```

```bash
yarn create astro
```

:::

:::: code-group label="Installation choices"

::: code-tab label="npm"

先安装依赖，再启动开发服务器。

```sh
npm install
npm run dev
```

保持终端运行，然后打开本地预览地址。

:::

::: code-tab label="pnpm"

使用 pnpm 安装并启动项目。

```sh
pnpm install
pnpm dev
```

- 需要 Node.js 22.23 或更新版本。
- 使用项目指定的 pnpm 版本。

:::

::::

::: code-group

```sh [:package: npm]
npm install rehype-code-group
```

```sh [:package: pnpm]
pnpm add rehype-code-group
```

:::

```sh npm2yarn
npm install rehype-code-group
```

:::: code-group label="Install dependencies" sync="firefly-package-manager" persist="local"

::: code-tab label="npm" value="npm"

```sh
npm install
```

:::

::: code-tab label="pnpm" value="pnpm"

```sh
pnpm install
```

:::

::::

:::: code-group label="Start development server" sync="firefly-package-manager" persist="local" orientation="vertical"

::: code-tab label="npm" value="npm"

```sh
npm run dev
```

:::

::: code-tab label="pnpm" value="pnpm"

```sh
pnpm dev
```

:::

::::
