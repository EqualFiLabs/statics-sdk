function parameterShape(parameter, eventInput = false) {
  return {
    type: parameter.type,
    ...(eventInput ? { indexed: Boolean(parameter.indexed) } : {}),
    ...(parameter.components ? {
      components: parameter.components.map((component) => ({
        name: component.name ?? "",
        ...parameterShape(component),
      })),
    } : {}),
  };
}

function itemShape(item) {
  return JSON.stringify({
    type: item.type,
    name: item.name,
    stateMutability: item.stateMutability,
    anonymous: Boolean(item.anonymous),
    inputs: item.inputs?.map((parameter) => parameterShape(parameter, item.type === "event")),
    outputs: item.outputs?.map((parameter) => parameterShape(parameter)),
  });
}

export function assertAbiSubset(label, entries, canonicalAbi) {
  const canonicalShapes = new Set(canonicalAbi.map(itemShape));
  const unmatched = entries.filter((entry) => !canonicalShapes.has(itemShape(entry)));
  if (unmatched.length > 0) {
    throw new Error(`${label} does not match the compiled ABI:\n${unmatched.map(itemShape).join("\n")}`);
  }
}
