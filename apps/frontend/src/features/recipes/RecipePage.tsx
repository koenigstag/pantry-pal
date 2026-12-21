import type { Recipe, RecipeDocument, RecipeStepItem } from '@pantry-pal/shared';
import {
  ArrowLeft,
  Check,
  Clock,
  ExternalLink,
  Plus,
  ShoppingCart,
  Star,
  Trash,
  Undo2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { observer } from 'mobx-react-lite';
import { Fragment, useEffect, useState, type ReactElement } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { LOCALE } from '../../i18n/locale';
import { messages } from '../../i18n/messages';
import { useNotices, useRecipes } from '../../stores/StoreContext';
import { cn } from '../../ui/cn';
import { Dialog } from '../../ui/Dialog';
import { IconButton } from '../../ui/IconButton';
import { SheetButton } from '../../ui/SheetButton';
import { ROUTES } from '../shell/navigation';
import { PageStatus } from '../shell/PageStatus';
import { CancelButton } from '../storage/ItemSheets';
import { CookSheet } from './CookSheet';
import { MissingIngredientSheet, type SheetIngredient } from './MissingIngredientSheet';
import {
  isIngredientListStep,
  languageName,
  quantityText,
  sameLanguage,
  timerText,
} from './recipeDisplay';
import { RecipeImage } from './RecipesPage';

type Loaded =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; recipe: Recipe };

const HEADER_BUTTON =
  'hover:bg-on-accent/15 md:text-ink-muted md:hover:bg-sunken md:hover:text-ink';

/** One recipe, `/recipes/:recipeId`, in the user's language where the server has a translation. */
export const RecipePage = observer(function RecipePage(): ReactElement {
  const { recipeId = '' } = useParams();
  const recipes = useRecipes();
  const notices = useNotices();
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  useEffect(() => {
    setLoaded({ state: 'loading' });
  }, [recipeId]);

  // Fetched again, keeping what is on screen, whenever what the household has
  // changed: its "at home" marks follow the shelves.
  const { revision } = recipes;
  useEffect(() => {
    let current = true;
    void (async () => {
      const result = await recipes.get(recipeId);
      if (!current) return;
      setLoaded((shown) =>
        result.ok
          ? { state: 'ready', recipe: result.value }
          : shown.state === 'ready'
            ? shown
            : { state: 'error', message: result.error },
      );
    })();
    return () => {
      current = false;
    };
  }, [recipes, recipeId, revision]);

  const recipe = loaded.state === 'ready' ? loaded.recipe : null;

  async function toggleFavourite(): Promise<void> {
    if (recipe === null) return;
    const favourite = !recipe.favourite;
    setLoaded({ state: 'ready', recipe: { ...recipe, favourite } });
    const failure = await recipes.setFavourite(recipe.id, favourite);
    if (failure !== null) {
      setLoaded({ state: 'ready', recipe: { ...recipe, favourite: !favourite } });
      notices.error(failure);
    }
  }

  async function remove(): Promise<void> {
    if (recipe === null) return;
    setConfirmingRemove(false);
    const failure = await recipes.remove(recipe.id);
    if (failure === null) void navigate(ROUTES.recipes, { replace: true });
    else notices.error(failure);
  }

  return (
    <div className="flex min-h-[calc(100dvh-var(--spacing-tab-bar))] flex-col md:min-h-dvh">
      <header className="bg-accent text-on-accent md:bg-transparent md:text-ink">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 md:px-6 md:pt-6">
          <Link
            to={ROUTES.recipes}
            aria-label={messages.recipes.back}
            title={messages.recipes.back}
            className={cn(
              'focus-ring flex size-10 items-center justify-center rounded-full transition-colors',
              HEADER_BUTTON,
            )}
          >
            <ArrowLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
          </Link>
          <div className="ms-auto flex items-center gap-1">
            {recipe?.sourceUrl != null && (
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={messages.recipes.source}
                title={messages.recipes.source}
                className={cn(
                  'focus-ring flex size-10 items-center justify-center rounded-full transition-colors',
                  HEADER_BUTTON,
                )}
              >
                <ExternalLink aria-hidden="true" className="size-5" />
              </a>
            )}
            {recipe !== null && recipe.householdId === null && (
              <IconButton
                icon={Star}
                label={recipe.favourite ? messages.recipes.unsave : messages.recipes.save}
                aria-pressed={recipe.favourite}
                onClick={() => void toggleFavourite()}
                className={cn(HEADER_BUTTON, recipe.favourite && '[&_svg]:fill-current')}
              />
            )}
            {recipe !== null && recipe.householdId !== null && (
              <IconButton
                icon={Trash}
                label={messages.recipes.remove}
                onClick={() => setConfirmingRemove(true)}
                className={HEADER_BUTTON}
              />
            )}
          </div>
        </div>
      </header>

      {loaded.state === 'loading' && <PageStatus title={messages.common.loading} />}
      {loaded.state === 'error' && <PageStatus tone="error" title={loaded.message} />}
      {recipe !== null && <RecipeView recipe={recipe} />}

      <Dialog
        variant="sheet"
        open={confirmingRemove}
        onClose={() => setConfirmingRemove(false)}
        title={recipe === null ? '' : messages.recipes.removeTitle(recipe.title)}
      >
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void remove()}
            className="focus-ring flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-danger px-4 font-semibold text-surface transition-opacity hover:opacity-90"
          >
            <Trash aria-hidden="true" className="size-5" />
            {messages.recipes.removeConfirm}
          </button>
          <CancelButton onClick={() => setConfirmingRemove(false)} />
        </div>
      </Dialog>
    </div>
  );
});

const RecipeView = observer(function RecipeView({ recipe }: { recipe: Recipe }): ReactElement {
  const recipes = useRecipes();
  const notices = useNotices();
  const { document } = recipe;
  const [missing, setMissing] = useState<SheetIngredient | null>(null);
  const [staple, setStaple] = useState<SheetIngredient | null>(null);
  const [cooking, setCooking] = useState(false);
  const [cooked, setCooked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ingredients = document.ingredients
    .map((ingredient, index) => ({
      key: `ingredient-${index}`,
      ingredient,
      atHome: recipe.inStock[index] === true,
      staple: recipe.staple[index] === true,
      similar: recipe.similar[index] === true,
    }))
    .filter(({ ingredient }) => ingredient.listed);
  const cookware = document.cookware.filter((item) => item.listed);
  // What is missing and known: a name that matched no ingredient can be neither bought nor tagged.
  const toBuy = [
    ...new Map(
      ingredients
        .filter(({ ingredient, atHome }) => !atHome && ingredient.ingredientId != null)
        .map(({ ingredient }) => [
          ingredient.ingredientId ?? '',
          { ingredientId: ingredient.ingredientId ?? '', name: ingredient.name },
        ]),
    ).values(),
  ];

  async function buyMissing(): Promise<void> {
    setBusy(true);
    const result = await recipes.buy(toBuy);
    setBusy(false);
    notices.info(
      result.ok ? messages.recipes.bought(result.value.added, result.value.listName) : result.error,
    );
  }

  async function dropStaple(ingredient: SheetIngredient): Promise<void> {
    setStaple(null);
    const failure = await recipes.setStaple(ingredient.ingredientId, false);
    notices.info(failure ?? messages.recipes.missing.stapleRemoved(ingredient.name));
  }

  async function undo(cookId: string): Promise<void> {
    setBusy(true);
    const result = await recipes.undoCook(cookId);
    setBusy(false);
    setCooked(null);
    notices.info(
      !result.ok
        ? result.error
        : result.value.skipped === 0
          ? messages.recipes.cook.undone
          : messages.recipes.cook.undoPartly(result.value.skipped),
    );
  }

  return (
    <article lang={recipe.locale} className="mx-auto w-full max-w-3xl px-4 pt-4 pb-8 md:px-8">
      {cooked !== null && (
        <output
          lang={LOCALE}
          className="mb-4 flex items-center gap-3 rounded-xl bg-accent-soft px-4 py-3 text-sm"
        >
          <Check aria-hidden="true" className="size-5 shrink-0 text-success" />
          <span className="min-w-0 flex-1">{messages.recipes.cook.done(recipe.title)}</span>
          <button
            type="button"
            aria-disabled={busy}
            onClick={() => void undo(cooked)}
            className="focus-ring flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-semibold text-accent aria-disabled:opacity-50"
          >
            <Undo2 aria-hidden="true" className="size-4" />
            {busy ? messages.recipes.cook.undoing : messages.recipes.cook.undo}
          </button>
          <IconButton
            icon={X}
            label={messages.common.close}
            size="sm"
            onClick={() => setCooked(null)}
          />
        </output>
      )}
      {recipe.imageUrl !== null && (
        <RecipeImage url={recipe.imageUrl} className="mb-4 aspect-video w-full rounded-xl" />
      )}
      <h1 className="text-2xl font-semibold tracking-tight break-words md:text-3xl">
        {recipe.title}
      </h1>

      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
        {document.time !== null && (
          <span className="flex items-center gap-1.5">
            <Clock aria-hidden="true" className="size-4" />
            {document.time}
          </span>
        )}
        {document.servings !== null && (
          <span className="flex items-center gap-1.5">
            <Users aria-hidden="true" className="size-4" />
            {messages.recipes.servings(document.servings)}
          </span>
        )}
        {!sameLanguage(recipe.locale, LOCALE) && (
          <span lang={LOCALE}>{messages.recipes.writtenIn(languageName(recipe.locale))}</span>
        )}
      </p>

      {document.description !== null && (
        <p className="mt-4 whitespace-pre-line">{document.description}</p>
      )}

      {ingredients.length > 0 && (
        <section className="mt-6">
          <h2
            className="mb-2 flex items-baseline justify-between gap-4 text-lg font-semibold"
            lang={LOCALE}
          >
            {messages.recipes.ingredients}
            {recipe.inStockCount > 0 && (
              <span className="text-sm font-medium text-success">
                {messages.recipes.inStock(recipe.inStockCount, recipe.ingredientCount)}
              </span>
            )}
          </h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {ingredients.map(({ key, ingredient, atHome, staple: always, similar }) => {
              const known =
                ingredient.ingredientId == null
                  ? null
                  : { name: ingredient.name, ingredientId: ingredient.ingredientId };
              return (
                <li key={key} className="flex items-center justify-between gap-3 px-4 py-2">
                  <span className="flex min-w-0 items-baseline gap-2 break-words">
                    {atHome ? (
                      <Check
                        aria-hidden="true"
                        className={cn(
                          'size-4 shrink-0 self-center',
                          similar ? 'text-ink-muted' : 'text-success',
                        )}
                      />
                    ) : (
                      <span aria-hidden="true" className="size-4 shrink-0" />
                    )}
                    <span>
                      {ingredient.name}
                      {atHome && !always && (
                        <span className="sr-only" lang={LOCALE}>
                          {` (${messages.recipes.haveIt})`}
                        </span>
                      )}
                      {ingredient.note !== null && (
                        <span className="text-ink-muted"> ({ingredient.note})</span>
                      )}
                      {similar && (
                        <span lang={LOCALE} className="ms-2 text-xs text-ink-muted">
                          {messages.recipes.similar}
                        </span>
                      )}
                      {always && known !== null && (
                        <button
                          type="button"
                          lang={LOCALE}
                          onClick={() => setStaple(known)}
                          className="focus-ring ms-2 cursor-pointer rounded-full bg-sunken px-2 py-0.5 text-xs text-ink-muted hover:text-ink"
                        >
                          {messages.recipes.staple}
                        </button>
                      )}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-end text-ink-muted tabular-nums">
                    {quantityText(ingredient.quantity)}
                    {!atHome && known !== null && (
                      <IconButton
                        icon={Plus}
                        size="sm"
                        label={messages.recipes.missing.open(ingredient.name)}
                        onClick={() => setMissing(known)}
                      />
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2" lang={LOCALE}>
            <button
              type="button"
              onClick={() => setCooking(true)}
              className="focus-ring flex h-10 cursor-pointer items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover"
            >
              <Utensils aria-hidden="true" className="size-4" />
              {messages.recipes.cook.open}
            </button>
            {toBuy.length > 0 && (
              <button
                type="button"
                aria-disabled={busy}
                onClick={() => void buyMissing()}
                className="focus-ring flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-medium transition-colors hover:bg-sunken aria-disabled:opacity-50"
              >
                <ShoppingCart aria-hidden="true" className="size-4" />
                {messages.recipes.buyMissing(toBuy.length)}
              </button>
            )}
          </div>
        </section>
      )}

      {cookware.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-lg font-semibold" lang={LOCALE}>
            {messages.recipes.cookware}
          </h2>
          <p>{cookware.map((item) => item.name).join(', ')}</p>
        </section>
      )}

      <Method document={document} />

      <MissingIngredientSheet ingredient={missing} onClose={() => setMissing(null)} />
      <CookSheet
        recipe={recipe}
        open={cooking}
        onClose={() => setCooking(false)}
        onCooked={(cookId) => setCooked(cookId)}
      />
      <Dialog
        variant="sheet"
        open={staple !== null}
        onClose={() => setStaple(null)}
        title={staple?.name ?? ''}
      >
        <div className="flex flex-col gap-2">
          <SheetButton
            icon={X}
            label={messages.recipes.missing.notStaple}
            onClick={() => {
              if (staple !== null) void dropStaple(staple);
            }}
          />
          <CancelButton onClick={() => setStaple(null)} />
        </div>
      </Dialog>
    </article>
  );
});

interface MethodSection {
  key: string;
  name: string | null;
  rows: Array<
    | { key: string; type: 'note'; text: string }
    | {
        key: string;
        type: 'step';
        number: number;
        items: Array<{ key: string; item: RecipeStepItem }>;
      }
  >;
}

/**
 * The steps to show, keyed by position — a recipe's text never reorders under
 * a reader — and numbered across the whole recipe, where Cooklang restarts the
 * count in each section. The ingredient-list step of an imported recipe is
 * left out: the list above shows it.
 */
function methodSections(document: RecipeDocument): MethodSection[] {
  let number = 0;
  return document.sections
    .map((section, sectionIndex) => ({
      key: `section-${sectionIndex}`,
      name: section.name,
      rows: section.content
        .map((content, index) => ({ content, key: `${sectionIndex}-${index}` }))
        .filter(({ content }) => !isIngredientListStep(content))
        .map(({ content, key }): MethodSection['rows'][number] => {
          if (content.type === 'note') return { key, type: 'note', text: content.text };
          number += 1;
          return {
            key,
            type: 'step',
            number,
            items: content.items.map((item, itemIndex) => ({ key: `${key}-${itemIndex}`, item })),
          };
        }),
    }))
    .filter((section) => section.rows.length > 0);
}

function Method({ document }: { document: RecipeDocument }): ReactElement | null {
  const sections = methodSections(document);
  if (sections.length === 0) return null;

  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg font-semibold" lang={LOCALE}>
        {messages.recipes.method}
      </h2>
      {sections.map((section) => (
        <Fragment key={section.key}>
          {section.name !== null && <h3 className="mt-4 mb-2 font-semibold">{section.name}</h3>}
          <ol className="flex flex-col gap-3">
            {section.rows.map((row) =>
              row.type === 'note' ? (
                <li
                  key={row.key}
                  className="list-none rounded-lg bg-sunken px-4 py-2 text-sm text-ink-muted"
                >
                  {row.text}
                </li>
              ) : (
                <li key={row.key} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent tabular-nums"
                  >
                    {row.number}
                  </span>
                  <p className="min-w-0 pt-0.5 break-words">
                    {row.items.map(({ key, item }) => (
                      <StepItem key={key} item={item} document={document} />
                    ))}
                  </p>
                </li>
              ),
            )}
          </ol>
        </Fragment>
      ))}
    </section>
  );
}

function StepItem({
  item,
  document,
}: {
  item: RecipeStepItem;
  document: RecipeDocument;
}): ReactElement {
  switch (item.type) {
    case 'text':
      return <>{item.value}</>;
    case 'ingredient': {
      const ingredient = document.ingredients[item.index];
      if (ingredient === undefined) return <></>;
      const amount = quantityText(ingredient.quantity);
      return (
        <>
          <strong className="font-semibold">{ingredient.alias ?? ingredient.name}</strong>
          {amount !== '' && <span className="text-ink-muted"> ({amount})</span>}
        </>
      );
    }
    case 'cookware':
      return <>{document.cookware[item.index]?.name ?? ''}</>;
    case 'timer': {
      const timer = document.timers[item.index];
      if (timer === undefined) return <></>;
      const amount = timerText(timer.quantity);
      return (
        <strong className="font-semibold">{amount !== '' ? amount : (timer.name ?? '')}</strong>
      );
    }
  }
}
