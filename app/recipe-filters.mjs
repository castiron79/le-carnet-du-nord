export function svSortWithSelected(list, selected = "Alla") {
  const unique = new Set(list.filter(Boolean));
  if (selected && selected !== "Alla") unique.add(selected);
  return ["Alla", ...[...unique].sort((a, b) => a.localeCompare(b, "sv"))];
}

export function computeHomeFacets(recipes, { query, protein, carb }, { matchesQuery }) {
  const hasQuery = Boolean(query && query.trim().length > 0);
  const matched = [];
  const proteinValues = [];
  const carbValues = [];

  for (const recipe of recipes) {
    const queryOk = !hasQuery || matchesQuery(recipe, query);
    if (!queryOk) continue;
    const protOk = protein === "Alla" || recipe.protein === protein;
    const carbOk = carb === "Alla" || recipe.carb === carb;

    if (carbOk) proteinValues.push(recipe.protein);
    if (protOk) carbValues.push(recipe.carb);
    if (protOk && carbOk) matched.push(recipe);
  }

  return {
    matched,
    proteins: svSortWithSelected(proteinValues, protein),
    carbs: svSortWithSelected(carbValues, carb),
  };
}

export function computeArchiveFacets(
  recipes,
  { query, protein, carb, tag, occasion, maxTime, favoritesOnly, favorites },
  { matchesQuery, getMinutes },
) {
  const hasQuery = Boolean(query && query.trim().length > 0);
  const matched = [];
  const proteinValues = [];
  const carbValues = [];
  const tagValues = [];
  const occasionValues = [];
  let has30 = false;
  let has60 = false;

  for (const recipe of recipes) {
    if (favoritesOnly && !favorites?.[recipe.id]) continue;
    if (hasQuery && !matchesQuery(recipe, query)) continue;

    const mins = getMinutes(recipe);
    const protOk = protein === "Alla" || recipe.protein === protein;
    const carbOk = carb === "Alla" || recipe.carb === carb;
    const tagOk = tag === "Alla" || (recipe.tags || []).includes(tag);
    const occOk = occasion === "Alla" || recipe.occasion === occasion;
    const timeOk = maxTime === "Alla" || (maxTime === "30" ? mins <= 30 : mins <= 60);

    if (carbOk && tagOk && occOk && timeOk) proteinValues.push(recipe.protein);
    if (protOk && tagOk && occOk && timeOk) carbValues.push(recipe.carb);
    if (protOk && carbOk && occOk && timeOk) {
      for (const t of recipe.tags || []) tagValues.push(t);
    }
    if (protOk && carbOk && tagOk && timeOk) occasionValues.push(recipe.occasion);
    if (protOk && carbOk && tagOk && occOk) {
      if (mins <= 30) has30 = true;
      if (mins <= 60) has60 = true;
    }
    if (protOk && carbOk && tagOk && occOk && timeOk) matched.push(recipe);
  }

  const timeOptions = ["Alla"];
  if (has30 || maxTime === "30") timeOptions.push("30");
  if (has60 || maxTime === "60") timeOptions.push("60");

  return {
    matched,
    proteins: svSortWithSelected(proteinValues, protein),
    carbs: svSortWithSelected(carbValues, carb),
    tags: svSortWithSelected(tagValues, tag),
    occasions: svSortWithSelected(occasionValues, occasion),
    timeOptions,
  };
}
