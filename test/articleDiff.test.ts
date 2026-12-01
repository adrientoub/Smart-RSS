import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { articleRefreshPatch, htmlToText } from "../src/scripts/bgprocess/modules/articleDiff.ts";

describe("htmlToText", () => {
    it("strips tags and keeps the readable text", () => {
        assert.equal(htmlToText("<p>Hello <em>there</em></p>"), "Hello there");
    });

    it("keeps top-level text that is not wrapped in an element", () => {
        // The DOM implementation iterated fragment.children and silently dropped
        // bare text nodes; this does not.
        assert.equal(htmlToText("Hello <b>world</b>"), "Hello world");
    });

    it("does not run words together across block boundaries", () => {
        assert.equal(htmlToText("<p>one</p><p>two</p>"), "one two");
        assert.equal(htmlToText("a<br>b"), "a b");
        assert.equal(htmlToText("<li>x</li><li>y</li>"), "x y");
    });

    it("keeps inline elements from splitting words", () => {
        assert.equal(htmlToText("un<em>believ</em>able"), "unbelievable");
    });

    it("drops script and style content", () => {
        assert.equal(htmlToText("<p>a</p><script>var x = 1;</script><p>b</p>"), "a b");
        assert.equal(htmlToText("<style>.x{color:red}</style>visible"), "visible");
    });

    it("drops comments", () => {
        assert.equal(htmlToText("<p>a<!-- hidden -->b</p>"), "ab");
    });

    it("decodes entities", () => {
        assert.equal(htmlToText("<p>caf&eacute; &amp; bar</p>"), "café & bar");
    });

    it("normalises non-breaking spaces to ordinary ones", () => {
        assert.equal(htmlToText("a&nbsp;b"), "a b");
    });

    it("treats encoded markup as literal text rather than tags", () => {
        assert.equal(htmlToText("<p>&lt;p&gt;not a tag&lt;/p&gt;</p>"), "<p>not a tag</p>");
    });

    it("collapses whitespace", () => {
        assert.equal(htmlToText("<p>  a\n\n   b\t</p>"), "a b");
    });

    it("returns an empty string for empty or missing input", () => {
        assert.equal(htmlToText(""), "");
        assert.equal(htmlToText(undefined as unknown as string), "");
    });
});

describe("articleRefreshPatch", () => {
    const article = (title: string, content: string) => ({ id: "article", title, content });

    it("reports no change when nothing changed", () => {
        const a = article("Title", "<p>Body</p>");
        assert.equal(articleRefreshPatch(a, article("Title", "<p>Body</p>")), undefined);
    });

    it("ignores markup-only changes", () => {
        assert.equal(
            articleRefreshPatch(
                article("Title", "<p>Body</p>"),
                article("Title", "<div class='x'>Body</div>")
            ),
            undefined
        );
    });

    it("ignores whitespace-only changes", () => {
        assert.equal(
            articleRefreshPatch(
                article("Title", "<p>Body</p>"),
                article("Title", "<p>  Body\n</p>")
            ),
            undefined
        );
    });

    it("ignores an added tracking script", () => {
        assert.equal(
            articleRefreshPatch(
                article("Title", "<p>Body</p>"),
                article("Title", "<p>Body</p><script>track()</script>")
            ),
            undefined
        );
    });

    it("updates changed visible text without overwriting unread or visited status", () => {
        const patch = articleRefreshPatch(
            article("Title", "<p>Body</p>"),
            article("Title", "<p>New body</p>")
        );
        assert.equal(patch.content, "<p>New body</p>");
        assert.deepEqual(patch.parsedContent, {});
        assert.equal("unread" in patch, false);
        assert.equal("visited" in patch, false);
    });

    it("resets unread and visited status when the title changes even with the same body", () => {
        const patch = articleRefreshPatch(
            article("Old", "<p>Body</p>"),
            article("New", "<p>Body</p>")
        );
        assert.equal(patch.title, "New");
        assert.equal(patch.unread, true);
        assert.equal(patch.visited, false);
    });

    it("ignores surrounding whitespace in titles", () => {
        assert.equal(
            articleRefreshPatch(
                article("  Title  ", "<p>Body</p>"),
                article("Title", "<p>Body</p>")
            ),
            undefined
        );
    });

    it("treats stored content with no readable text as changed", () => {
        assert.equal(
            articleRefreshPatch(
                article("Title", "<script>x()</script>"),
                article("Title", "<p>Body</p>")
            ).content,
            "<p>Body</p>"
        );
        assert.equal(
            articleRefreshPatch(article("Title", ""), article("Title", "<p>Body</p>")).content,
            "<p>Body</p>"
        );
    });

    it("tolerates a missing title", () => {
        assert.equal(
            articleRefreshPatch(
                { id: "article", title: undefined, content: "<p>Body</p>" },
                { content: "<p>Body</p>" }
            ),
            undefined
        );
    });
});
