import { useAppSelector, useAppDispatch } from "@/contexts/popup/hooks";
import { useI18n } from "@/common/i18n/react";
import {
  selectBookmarks,
  selectBookmarksLoading,
  loadBookmarksAsync,
  removeBookmarkAsync,
  addBookmarkAsync,
} from "./bookmarksSlice";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import { Image } from "@/components/Image";
import { Loading } from "@/components/Loading";
import { ScrollContainer } from "@/components/ScrollContainer/ScrollContainer";
import { BookmarkTrash } from "./BookmarkTrash";

import style from "./Bookmarks.module.scss";

import type { BookmarkInfo } from "./bookmarksSlice";

const STOP_WORDS = new Set([
  "from",
  "of",
  "the",
  "and",
  "in",
  "to",
  "a",
  "an",
  "on",
  "for",
]);

const slugToTitle = (url: string) => {
  try {
    const slug = new URL(url).pathname.split("/").filter(Boolean)[0] ?? "";

    return slug
      .split("-")
      .filter(Boolean)
      .map((word, index) =>
        index > 0 && STOP_WORDS.has(word)
          ? word
          : word[0].toUpperCase() + word.slice(1)
      )
      .join(" ");
  } catch {
    return "";
  }
};

const splitTitle = (title: string) => {
  const index = title.indexOf(" | ");

  if (index === -1) return { game: "", map: title };

  return {
    game: title.slice(0, index).trim(),
    map: title.slice(index + 3).trim(),
  };
};

const openBookmark = (event: React.MouseEvent, url: string) => {
  if (event.button === 1 || (event.button === 0 && event.ctrlKey)) {
    void browser.tabs.create({ url });
    window.close();
  } else if (event.button === 0) {
    void browser.tabs.update({ url });
    window.close();
  }
};

const DocRow = ({
  bookmark,
  onRemove,
}: {
  bookmark: BookmarkInfo;
  onRemove: () => void;
}) => {
  const { t } = useI18n();

  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: bookmark.url,
    data: bookmark,
  });

  const { map } = splitTitle(bookmark.title);

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={clsx(style.doc, { [style.dragging]: isDragging })}
      onClick={(event) => openBookmark(event, bookmark.url)}
      onAuxClick={(event) => openBookmark(event, bookmark.url)}
      title={t("maps.open")}
    >
      <span className={style.docIcon}>
        <Image
          className={style.docImage}
          src={bookmark.preview}
          hideOnFail
          draggable={false}
        />
      </span>

      <span className={style.docName}>{map}</span>

      <button
        type="button"
        className={style.docRemove}
        title={t("maps.delete")}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onRemove();
        }}
      >
        ✕
      </button>

      <span className={style.docGo}>→</span>
    </div>
  );
};

export const Bookmarks = ({}: Bookmarks.Props) => {
  const dispatch = useAppDispatch();
  const { t } = useI18n();

  const bookmarks = useAppSelector(selectBookmarks);
  const loading = useAppSelector(selectBookmarksLoading);

  const [showTrash, setShowTrash] = React.useState(false);
  const [activeBookmarkUrl, setActiveBookmarkUrl] = React.useState<
    string | null
  >(null);

  const activeBookmark = React.useMemo(() => {
    return activeBookmarkUrl
      ? bookmarks.find((b) => b.url === activeBookmarkUrl) || null
      : null;
  }, [activeBookmarkUrl, bookmarks]);

  const groups = React.useMemo(() => {
    const result: { game: string; items: BookmarkInfo[] }[] = [];

    for (const bookmark of bookmarks) {
      const parts = splitTitle(bookmark.title);
      const game = parts.game || slugToTitle(bookmark.url) || t("maps.other");

      let group = result.find((item) => item.game === game);
      if (!group) {
        group = { game, items: [] };
        result.push(group);
      }

      group.items.push(bookmark);
    }

    return result;
  }, [bookmarks, t]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 10,
      },
    })
  );

  React.useEffect(() => {
    dispatch(loadBookmarksAsync());
  }, []);

  const onDragEnd = (e: DragEndEvent) => {
    setActiveBookmarkUrl(null);
    setShowTrash(false);

    if (e.over && e.over.id === "bookmark-trash") {
      const bookmark = e.active.data.current as BookmarkInfo;
      void dispatch(removeBookmarkAsync(bookmark.url));
    }
  };

  const onDragStart = (e: DragEndEvent) => {
    setActiveBookmarkUrl((e.active.data.current as BookmarkInfo).url);
    setShowTrash(true);
  };

  return (
    <Loading loading={loading} spinnerSize={"2rem"}>
      <DndContext
        onDragEnd={onDragEnd}
        onDragStart={onDragStart}
        sensors={sensors}
      >
        <div className={style.maps}>
          <div className={style.head}>
            <span className={style.title}>{t("maps.title")}</span>
            <span className={style.count}>
              {t("maps.count", { count: bookmarks.length })}
            </span>
          </div>

          <ScrollContainer className={style.list} locked={showTrash}>
            {groups.length === 0 ? (
              <div className={style.empty}>{t("maps.empty")}</div>
            ) : (
              groups.map((group) => (
                <section key={group.game} className={style.drawer}>
                  <div className={style.label}>
                    <span className={style.pin} />
                    <span className={style.game}>{group.game}</span>
                    <span className={style.drawerCount}>
                      {t("maps.mapsCount", { count: group.items.length })}
                    </span>
                  </div>

                  {group.items.map((bookmark) => (
                    <DocRow
                      key={bookmark.url}
                      bookmark={bookmark}
                      onRemove={() =>
                        void dispatch(removeBookmarkAsync(bookmark.url))
                      }
                    />
                  ))}
                </section>
              ))
            )}
          </ScrollContainer>

          <button
            type="button"
            className={style.add}
            onClick={() => void dispatch(addBookmarkAsync())}
          >
            {t("maps.add")}
          </button>
        </div>

        <BookmarkTrash show={showTrash} />
        <DragOverlay>
          {activeBookmark ? (
            <div className={style.overlayDoc}>{activeBookmark.title}</div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </Loading>
  );
};

export namespace Bookmarks {
  export interface Props {}
}
