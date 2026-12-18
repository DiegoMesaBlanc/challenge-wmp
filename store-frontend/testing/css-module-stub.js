// A CSS Module resolves to its own class names, so a test can query them.
export default new Proxy({}, { get: (_target, key) => String(key) });
