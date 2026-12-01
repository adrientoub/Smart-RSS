import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { applyDataChange } from "../src/scripts/shared/dataMirror.ts";
import { items, stores } from "../src/scripts/shared/stores.ts";
import { uiStore } from "../src/scripts/app/state/uiState.ts";

Reflect.set(globalThis, "browser", {
    storage: { local: {}, onChanged: { addListener() {} } },
});
const { listArticles, rebuildArticleList, startArticleList } =
    await import("../src/scripts/app/state/articleList.ts");
Reflect.deleteProperty(globalThis, "browser");

startArticleList();

beforeEach(() => {
    uiStore.setState({
        query: { feeds: ["selected"], filter: null, name: null, multiple: false, unreadOnly: true },
    });
    items.reset([
        { id: "updated", sourceID: "selected", unread: false },
        { id: "unselected", sourceID: "other", unread: false },
        { id: "trashed", sourceID: "selected", unread: false, trashed: true },
    ]);
    rebuildArticleList();
});

const visibleIds = () => listArticles().map((item) => item.id);

test("an existing article made unread by a refresh joins the open unread-only list", () => {
    assert.deepEqual(visibleIds(), []);

    applyDataChange(stores, {
        store: "items",
        changed: [
            { id: "updated", attrs: { title: "Refreshed title", unread: true } },
            { id: "unselected", attrs: { unread: true } },
            { id: "trashed", attrs: { unread: true } },
        ],
    });
    assert.deepEqual(visibleIds(), ["updated"]);

    applyDataChange(stores, {
        store: "items",
        changed: [{ id: "updated", attrs: { unread: false, visited: true } }],
    });
    assert.deepEqual(visibleIds(), ["updated"]);
    assert.equal(listArticles()[0].unread, false);
});

test("new arrivals respect the unread filter", () => {
    applyDataChange(stores, {
        store: "items",
        added: [
            { id: "new-unread", sourceID: "selected" },
            { id: "new-read", sourceID: "selected", unread: false },
        ],
    });
    assert.deepEqual(visibleIds(), ["new-unread"]);
});
