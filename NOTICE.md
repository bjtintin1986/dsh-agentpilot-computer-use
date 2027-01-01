# Third-party notices

This distribution is a modified version (3.5.0: the cross-client port) of
**dsh-arya-computer-use** (https://github.com/KonnectSuite/dsh-arya-computer-use),
Copyright (c) 2026 KonnectSuite, released under the MIT License.
Modifications for this distribution: Copyright (c) 2027 西装暴徒. The original
`LICENSE` file is kept unchanged in this repository; nothing in the MIT terms is
narrowed by this package.

## MIT components (full notice retained below)

- **dsh-arya-computer-use** — https://github.com/KonnectSuite/dsh-arya-computer-use
  — Copyright (c) 2026 KonnectSuite — the plugin this package is derived from.
- **dsh-computer-use-win** — https://github.com/Yu-tao-Li/dsh-computer-use-win
  — Copyright (c) 2026 Yu-tao-Li, Copyright (c) 2026 cgissing — the takeover
  helper design (window frame, banner, progress panel, Esc stop) is adapted from it.
- **windows-computer-use** — https://github.com/cgissing/windows-computer-use
  — Copyright (c) 2026 cgissing — upstream of the takeover helper design.

```text
MIT License

Copyright (c) 2026 KonnectSuite
Copyright (c) 2027 西装暴徒
Copyright (c) 2026 Yu-tao-Li
Copyright (c) 2026 cgissing

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Apache-2.0 engines (pinned npm dependencies, not vendored)

This plugin drives the desktop through two Apache-2.0 engines by Vercel Labs,
consumed as pinned npm dependencies; their own `LICENSE` files ship inside
`node_modules` when installed and are not modified here.

- **agent-desktop** — https://github.com/vercel-labs/agent-desktop (Apache-2.0),
  npm `agent-desktop@1.4.1`. Native accessibility-tree computer use
  (Windows UIA / macOS AX / Linux AT-SPI). Mirror used for reference and
  upstream sync: https://github.com/KonnectSuite/dsh-arya-agent-desktop.
- **agent-browser** — https://github.com/vercel-labs/agent-browser (Apache-2.0),
  npm `agent-browser@0.45.1`. Web lane (CDP browser automation); its native
  binary arrives as an optional platform package (`@agent-browser/cli-*`).

All engine binaries remain under their original Apache-2.0 terms; this
package's MIT license covers only the plugin code in this repository.
