import { specificationModelSearchClauses } from '@/lib/productModel.util';

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Singular/plural variants so "fryers" matches "Fryer" and vice versa. */
export function searchTermVariants(term: string): string[] {
  const trimmed = term.trim();
  if (!trimmed) return [];

  const variants = new Set<string>([trimmed]);

  const addVariants = (word: string) => {
    const w = word.toLowerCase();
    if (w.length < 3) return;

    if (w.endsWith('ies') && w.length > 4) {
      variants.add(word.slice(0, -3) + 'y');
      variants.add(term.slice(0, -3) + 'ies');
    }
    if (w.endsWith('es') && w.length > 4) {
      variants.add(word.slice(0, -2));
    }
    if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) {
      variants.add(word.slice(0, -1));
    }
    if (!w.endsWith('s') || w.endsWith('ss')) {
      variants.add(word + 's');
    }
  };

  addVariants(trimmed);
  for (const token of trimmed.split(/\s+/).filter((t) => t.length >= 2)) {
    variants.add(token);
    addVariants(token);
  }

  return [...variants].filter((v) => v.length >= 1);
}

export function regexAlternationForVariants(
  variants: string[],
): { $regex: string; $options: 'i' } | null {
  const escaped = [...new Set(variants.map((v) => v.trim()).filter((v) => v.length >= 2))].map(
    escapeRegex,
  );
  if (!escaped.length) return null;
  return { $regex: escaped.join('|'), $options: 'i' };
}

function textFieldOrClauses(regex: { $regex: string; $options: 'i' }): Record<string, unknown>[] {
  return [{ name: regex }, { productModel: regex }, ...specificationModelSearchClauses(regex)];
}

/** Mongo `$or` / `$and` clauses for storefront product text search. */
export function buildPublicProductTextSearchFilter(search: string): Record<string, unknown> | null {
  const trimmed = search.trim();
  if (!trimmed) return null;

  const tokens = trimmed.split(/\s+/).filter((t) => t.length >= 1);

  if (tokens.length === 1) {
    const regex = regexAlternationForVariants(searchTermVariants(tokens[0]));
    if (!regex) return null;
    return { $or: textFieldOrClauses(regex) };
  }

  return {
    $and: tokens.map((token) => {
      const regex = regexAlternationForVariants(searchTermVariants(token));
      if (!regex) {
        return { $or: [{ name: { $regex: escapeRegex(token), $options: 'i' } }] };
      }
      return { $or: textFieldOrClauses(regex) };
    }),
  };
}

/** Regex for matching category titles during product search. */
export function categoryTitleSearchRegex(search: string): { $regex: string; $options: 'i' } | null {
  const tokens = search.trim().split(/\s+/).filter((t) => t.length >= 2);
  if (!tokens.length) {
    const single = regexAlternationForVariants(searchTermVariants(search.trim()));
    return single;
  }
  const allVariants = tokens.flatMap((t) => searchTermVariants(t));
  return regexAlternationForVariants(allVariants);
}