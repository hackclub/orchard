import { posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export function resolveSiblingLink(source, href) {
  return href.replace(/^\.\/([a-z0-9-]+)\.md(?=#)/, (_, slug) =>
    posix.join('/', posix.dirname(source), slug === 'index' ? '' : slug, '/')
  );
}

export default function remarkSiblingLinks() {
  const docsDir = fileURLToPath(new URL('../content/docs/', import.meta.url));
  return (tree, file) => {
    if (!file.path) return;
    const source = relative(docsDir, file.path).replaceAll('\\', '/');
    if (source.startsWith('..')) return;

    function visit(node) {
      if (node.type === 'link') node.url = resolveSiblingLink(source, node.url);
      node.children?.forEach(visit);
    }

    visit(tree);
  };
}
