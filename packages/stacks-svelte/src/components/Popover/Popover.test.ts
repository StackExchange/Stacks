import { mount, unmount, tick, createRawSnippet } from "svelte";
import type { Strategy } from "@floating-ui/core";
import sinon from "sinon";
import { expect } from "@open-wc/testing";
import { render, screen, waitFor } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { resetMouse, sendMouse, setViewport } from "@web/test-runner-commands";
import { createSvelteComponentsSnippet } from "../../../test-utils";

import {
    Popover,
    PopoverContent,
    PopoverReference,
    PopoverCloseButton,
} from "..";

const defaultProps = {
    id: "test",
};

const waitForFloatingPosition = () =>
    new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => resolve());
        });
    });

const stubHoverSupport = (initialMatches: boolean) => {
    let matches = initialMatches;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const mediaQueryList = {
        get matches() {
            return matches;
        },
        media: "(hover: hover)",
        addEventListener: (
            _type: string,
            listener: (event: MediaQueryListEvent) => void
        ) => listeners.add(listener),
        removeEventListener: (
            _type: string,
            listener: (event: MediaQueryListEvent) => void
        ) => listeners.delete(listener),
    } as unknown as MediaQueryList;

    sinon.stub(window, "matchMedia").returns(mediaQueryList);

    return {
        setMatches(nextMatches: boolean) {
            matches = nextMatches;
            const event = { matches } as MediaQueryListEvent;
            listeners.forEach((listener) => listener(event));
        },
    };
};

const pointerClick = (
    element: Element,
    pointerType: "touch" | "pen",
    focusBeforePointerup = false
) => {
    element.dispatchEvent(
        new PointerEvent("pointerdown", {
            bubbles: true,
            pointerType,
        })
    );
    if (focusBeforePointerup && element instanceof HTMLElement) {
        element.focus();
    }
    element.dispatchEvent(
        new PointerEvent("pointerup", { bubbles: true, pointerType })
    );
    element.dispatchEvent(
        new PointerEvent("click", { bubbles: true, pointerType, detail: 1 })
    );
};

const tap = (element: HTMLElement) => {
    pointerClick(element, "touch", true);
};

const defaultChildren = {
    reference: {
        component: PopoverReference,
        props: {
            children: createRawSnippet(() => ({
                render: () => "<button>Trigger</button>",
            })),
        },
    },
    content: {
        component: PopoverContent,
        props: {
            children: createRawSnippet(() => ({
                render: () => "<span>Popover Content</span>",
            })),
        },
    },
    closeButton: {
        component: PopoverCloseButton,
        props: {
            label: "Close",
        },
    },
};

afterEach(() => {
    sinon.restore();
    document
        .querySelectorAll("[data-testid='popover-outside-button']")
        .forEach((el) => el.remove());
});

describe("Popover", () => {
    it("should show/hide the popover content when the user click on the reference", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.queryByRole("dialog")).not.to.exist;

        const button = screen.getByRole("button");
        await userEvent.click(button);
        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(button);
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should work as expected also with external references specified via element id", async () => {
        const externalButtonSnippet = createRawSnippet(() => ({
            render: () =>
                "<div><button id='external-reference'>External Reference</button></div>",
            setup: (target) => {
                const popover = mount(Popover, {
                    target,
                    props: {
                        ...defaultProps,
                        children: createSvelteComponentsSnippet([
                            {
                                component: PopoverReference,
                                props: {
                                    elementId: "external-reference",
                                },
                            },
                            defaultChildren.content,
                        ]),
                    },
                });
                return () => {
                    unmount(popover);
                };
            },
        }));
        render(externalButtonSnippet);

        const externalReference = screen.getByRole("button", {
            name: "External Reference",
        });
        expect(screen.queryByRole("dialog")).not.to.exist;

        await userEvent.click(externalReference);
        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(externalReference);
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should render popover content on mount if autoshow is set", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;
    });

    it("should allow to change the aria role of the popover content when appropriate", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            role: "menu",
                            children: createRawSnippet(() => ({
                                render: () => "<span>Popover Content</span>",
                            })),
                        },
                    },
                ]),
            },
        });

        expect(screen.getByRole("menu")).to.exist;
    });

    it("add classes to the s-popover element when the class prop is provided", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            class: "custom-class",
                            children: createRawSnippet(() => ({
                                render: () => "<span>Popover Content</span>",
                            })),
                        },
                    },
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.have.class("custom-class");
    });

    it("add classes to the s-popover--content element when the contentClass prop is provided", async () => {
        const { container } = render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            contentClass: "custom-class",
                            children: createRawSnippet(() => ({
                                render: () => "<span>Popover Content</span>",
                            })),
                        },
                    },
                ]),
            },
        });

        const innerContentElement = container.querySelector(
            ".s-popover--content"
        );

        expect(innerContentElement).to.exist;
        expect(innerContentElement).to.have.class("custom-class");
    });

    it("should add aria-label to the popover when the ariaLabel prop is provided", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            ariaLabel: "Popover with content",
                            children: createRawSnippet(() => ({
                                render: () => "<span>Popover Content</span>",
                            })),
                        },
                    },
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.have.attribute(
            "aria-label",
            "Popover with content"
        );
    });

    it("should add aria-labelledby to the popover when the ariaLabelledby prop is provided", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            ariaLabelledby: "my-label-id",
                            children: createRawSnippet(() => ({
                                render: () => "<span>Popover Content</span>",
                            })),
                        },
                    },
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.have.attribute(
            "aria-labelledby",
            "my-label-id"
        );
    });

    it("should not add aria-label or aria-labelledby when not provided", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        const dialog = screen.getByRole("dialog");
        expect(dialog).not.to.have.attribute("aria-label");
        expect(dialog).not.to.have.attribute("aria-labelledby");
    });

    it("add classes to the popover close button component when the class prop is provided", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            children: createSvelteComponentsSnippet([
                                {
                                    component: PopoverCloseButton,
                                    props: {
                                        label: "Close",
                                        class: "custom-class",
                                    },
                                },
                            ]),
                        },
                    },
                ]),
            },
        });

        expect(screen.getByRole("button", { name: "Close" })).to.have.class(
            "custom-class"
        );
    });

    it("should hide the popover content when the user click outside the popover", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(document.body);
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should hide the popover content when the user click on the close button", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            children: createSvelteComponentsSnippet([
                                defaultChildren.closeButton,
                            ]),
                        },
                    },
                ]),
            },
        });

        await userEvent.click(screen.getByRole("button", { name: "Trigger" }));
        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.queryByRole("dialog")).not.to.exist;
        expect(screen.queryByRole("button", { name: "Trigger" })).to.have.focus;
    });

    it("should hide the popover content when the user press the escape key", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should control popover visibility externally when the visible prop is provided", async () => {
        const { rerender } = render(Popover, {
            props: {
                ...defaultProps,
                visible: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;

        rerender({ visible: false });
        await tick();
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should dispatch close event when popover is controlled and user clicks on the close button", async () => {
        const onCloseButtonClick = sinon.spy();
        render(Popover, {
            props: {
                ...defaultProps,
                visible: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            children: createSvelteComponentsSnippet([
                                {
                                    component: PopoverCloseButton,
                                    props: {
                                        label: "Close",
                                        onclick: onCloseButtonClick,
                                    },
                                },
                            ]),
                        },
                    },
                ]),
            },
        });

        await userEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onCloseButtonClick).to.have.been.calledOnce;
    });

    it("should throw an error if subcomponents like popover content are rendered outside the popover component", () => {
        expect(() => render(PopoverContent)).to.throw(
            "<PopoverContent /> is missing a parent <Popover /> component."
        );

        expect(() => render(PopoverReference)).to.throw(
            "<PopoverReference /> is missing a parent <Popover /> component."
        );

        expect(() => render(PopoverCloseButton)).to.throw(
            "<PopoverCloseButton /> is missing a parent <Popover /> component."
        );
    });

    it("should correctly fire open and close events when the popover opens or closes respectively", async () => {
        const onOpenSpy = sinon.spy();
        const onCloseSpy = sinon.spy();

        render(Popover, {
            props: {
                ...defaultProps,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
                onopen: onOpenSpy,
                onclose: onCloseSpy,
            },
        });

        await userEvent.click(screen.getByRole("button"));
        expect(onOpenSpy).to.have.been.calledOnce;

        await userEvent.click(document.body);
        expect(onCloseSpy).to.have.been.calledOnce;
    });

    it("should not close the popover when the dismissable prop is set to false", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                dismissible: false,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            children: createSvelteComponentsSnippet([
                                defaultChildren.closeButton,
                            ]),
                        },
                    },
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(document.body);
        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(screen.getByRole("button", { name: "Trigger" }));
        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should fire onoutclick callback when clicking outside the popover", async () => {
        const onOutsideClickSpy = sinon.spy();

        render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                onoutclick: onOutsideClickSpy,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;

        await userEvent.click(document.body);
        expect(onOutsideClickSpy).to.have.been.calledOnce;
        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    it("should trap focus within the popover content when the trapFocus prop is set to true", async () => {
        render(Popover, {
            props: {
                ...defaultProps,
                trapFocus: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    {
                        component: PopoverContent,
                        props: {
                            children: createRawSnippet(() => ({
                                render: () =>
                                    '<span><input type="text" /></span>',
                                setup: (target) => {
                                    const closeButton = mount(
                                        PopoverCloseButton,
                                        {
                                            target,
                                            props: {
                                                label: "Close",
                                            },
                                        }
                                    );
                                    return () => {
                                        unmount(closeButton);
                                    };
                                },
                            })),
                        },
                    },
                ]),
            },
        });

        // To keep the test suite stable We need a delay before asserting on the focus
        // (10ms is an euristic value that seems to be enough for the focus to be set by the browser)
        const delay = (ms: number) =>
            new Promise((resolve) => setTimeout(resolve, ms));

        await userEvent.click(screen.getByRole("button", { name: "Trigger" }));
        await delay(10);
        expect(screen.getByRole("textbox")).to.have.focus;

        await userEvent.tab();
        await delay(10);
        expect(screen.getByRole("button", { name: "Close" })).to.have.focus;

        await userEvent.tab();
        await delay(10);
        expect(screen.getByRole("textbox")).to.have.focus;

        await userEvent.tab({ shift: true });
        await delay(10);
        expect(screen.getByRole("button", { name: "Close" })).to.have.focus;

        await userEvent.click(screen.getByRole("button", { name: "Close" }));
        await delay(10);
        expect(screen.getByRole("button", { name: "Trigger" })).to.have.focus;
    });

    it("should render the popover content in the correct placement", async () => {
        // TODO: placement should be tested with visual regression tests
        // need to provide a large enough viewport size to prevent the flip
        // middleware from changing the placement
        await setViewport({ width: 640, height: 640 });

        const viewportSnippet = createRawSnippet(() => ({
            render: () => "<div class='w100 h100 d-flex flex__center'></div>",
            setup: (target) => {
                const popover = mount(Popover, {
                    target,
                    props: {
                        ...defaultProps,
                        placement: "top",
                        children: createSvelteComponentsSnippet([
                            defaultChildren.reference,
                            defaultChildren.content,
                        ]),
                    },
                });
                return () => {
                    unmount(popover);
                };
            },
        }));

        render(viewportSnippet);

        await userEvent.click(screen.getByRole("button"));

        expect(screen.getByRole("dialog")).to.have.attribute(
            "data-popper-placement",
            "top"
        );
    });

    it("should shift the popover content horizontally when it would overflow the viewport", async () => {
        await setViewport({ width: 260, height: 260 });

        render(Popover, {
            props: {
                ...defaultProps,
                placement: "bottom",
                children: createSvelteComponentsSnippet([
                    {
                        component: PopoverReference,
                        props: {
                            children: createRawSnippet(() => ({
                                render: () =>
                                    '<button style="position: fixed; top: 80px; left: 220px;">Trigger</button>',
                            })),
                        },
                    },
                    {
                        component: PopoverContent,
                        props: {
                            class: "w-auto wmn0",
                            children: createRawSnippet(() => ({
                                render: () =>
                                    '<span style="box-sizing: border-box; display: block; width: 160px;">Popover Content</span>',
                            })),
                        },
                    },
                ]),
            },
        });

        await userEvent.click(screen.getByRole("button"));
        await waitForFloatingPosition();

        const rect = screen.getByRole("dialog").getBoundingClientRect();

        expect(Math.ceil(rect.right)).to.be.at.most(window.innerWidth);
    });

    it("should not throw any error if the component is unmounted while the popover is open", async () => {
        const { unmount } = render(Popover, {
            props: {
                ...defaultProps,
                autoshow: true,
                children: createSvelteComponentsSnippet([
                    defaultChildren.reference,
                    defaultChildren.content,
                ]),
            },
        });

        expect(screen.getByRole("dialog")).to.exist;

        unmount();

        expect(screen.queryByRole("dialog")).not.to.exist;
    });

    const strategies = ["absolute", "fixed"] as Strategy[];

    strategies.forEach((strategy) => {
        it("should render the popover content with the correct position strategy", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    strategy,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            await userEvent.click(screen.getByRole("button"));

            const style = expect(screen.getByRole("dialog")).to.have.attribute(
                "style"
            );
            expect(style.to.contain(`position: ${strategy};`));
        });
    });

    describe("when not in tooltip mode", () => {
        const focusableContent = {
            component: PopoverContent,
            props: {
                children: createRawSnippet(() => ({
                    render: () =>
                        '<button type="button">Popover action</button>',
                })),
            },
        };

        const focusableMenuContent = {
            component: PopoverContent,
            props: {
                role: "menu",
                children: createRawSnippet(() => ({
                    render: () =>
                        '<button type="button" role="menuitem">Popover action</button>',
                })),
            },
        };

        const focusableNestedMenuContent = {
            component: PopoverContent,
            props: {
                children: createRawSnippet(() => ({
                    render: () => `
                        <ul class="s-menu" role="menu">
                            <li class="s-menu--item" role="none">
                                <button type="button" role="menuitem">Popover action</button>
                            </li>
                        </ul>
                    `,
                })),
            },
        };

        const menuContent = {
            component: PopoverContent,
            props: {
                role: "menu",
                children: createRawSnippet(() => ({
                    render: () => "<span>Popover Content</span>",
                })),
            },
        };

        const addOutsideButton = () => {
            const outsideButton = document.createElement("button");
            outsideButton.type = "button";
            outsideButton.textContent = "Outside action";
            outsideButton.dataset.testid = "popover-outside-button";
            document.body.append(outsideButton);
            return outsideButton;
        };

        it("should throw an error if the reference element provided does not have any children of role button", () => {
            expect(() =>
                render(Popover, {
                    props: {
                        ...defaultProps,
                        children: createSvelteComponentsSnippet([
                            {
                                component: PopoverReference,
                                props: {
                                    children: createRawSnippet(() => ({
                                        render: () =>
                                            "<span>non-button-role element</span>",
                                    })),
                                },
                            },
                            defaultChildren.content,
                        ]),
                    },
                })
            ).to.throw(
                "Reference element must have a role of 'button' for uncontrolled popovers."
            );
        });

        it("should not throw an error if the reference element has any children of role button", () => {
            expect(() =>
                render(Popover, {
                    props: {
                        ...defaultProps,
                        children: createSvelteComponentsSnippet([
                            {
                                component: PopoverReference,
                                props: {
                                    children: createRawSnippet(() => ({
                                        render: () =>
                                            "<li><button>button</button></li>",
                                    })),
                                },
                            },
                            defaultChildren.content,
                        ]),
                    },
                })
            ).not.to.throw();
        });

        it("should automatically apply the correct aria attributes to the elements", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    autoshow: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const reference = screen.getByRole("button");

            expect(reference).to.have.attribute(
                "aria-controls",
                "test-popover"
            );
            expect(reference).to.have.attribute("aria-expanded", "true");

            await userEvent.click(reference);
            expect(reference).to.have.attribute("aria-expanded", "false");
        });

        it("should keep the popover open when focus moves from the reference into the content", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableMenuContent,
                    ]),
                },
            });

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            await userEvent.tab();

            expect(screen.getByRole("menuitem", { name: "Popover action" })).to
                .have.focus;
            expect(screen.getByRole("menu")).to.exist;
            expect(reference).to.have.attribute("aria-expanded", "true");
        });

        it("should keep the popover open when focus moves from the content back to the reference", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableMenuContent,
                    ]),
                },
            });

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            await userEvent.tab();
            expect(screen.getByRole("menuitem", { name: "Popover action" })).to
                .have.focus;

            await userEvent.tab({ shift: true });

            expect(reference).to.have.focus;
            expect(screen.getByRole("menu")).to.exist;
            expect(reference).to.have.attribute("aria-expanded", "true");
        });

        it("should close the popover without restoring focus when focus moves outside", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableMenuContent,
                    ]),
                },
            });
            const outsideButton = addOutsideButton();

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            await userEvent.tab();
            await userEvent.tab();

            expect(outsideButton).to.have.focus;
            await waitFor(
                () => expect(screen.queryByRole("menu")).not.to.exist
            );
            expect(reference).to.have.attribute("aria-expanded", "false");
            expect(reference).not.to.have.focus;
        });

        it("should close the popover when focus leaves a popover containing a menu", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableNestedMenuContent,
                    ]),
                },
            });
            const outsideButton = addOutsideButton();

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            await userEvent.tab();
            await userEvent.tab();

            expect(outsideButton).to.have.focus;
            await waitFor(
                () => expect(screen.queryByRole("menu")).not.to.exist
            );
            expect(reference).to.have.attribute("aria-expanded", "false");
            expect(reference).not.to.have.focus;
        });

        it("should stay open when focus moves outside a non-menu popover", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableContent,
                    ]),
                },
            });
            const outsideButton = addOutsideButton();

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("dialog")).to.exist;

            await userEvent.tab();
            await userEvent.tab();

            expect(outsideButton).to.have.focus;
            expect(screen.getByRole("dialog")).to.exist;
            expect(reference).to.have.attribute("aria-expanded", "true");
            expect(reference).not.to.have.focus;
        });

        it("should stay open when focus leaves a menu popover that is not dismissible", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    dismissible: false,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableMenuContent,
                    ]),
                },
            });
            const outsideButton = addOutsideButton();

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            await userEvent.tab();
            await userEvent.tab();

            expect(outsideButton).to.have.focus;
            expect(screen.getByRole("menu")).to.exist;
            expect(reference).to.have.attribute("aria-expanded", "true");
            expect(reference).not.to.have.focus;
        });

        it("should close the popover when focus moves from the reference directly outside", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        menuContent,
                    ]),
                },
            });
            const outsideButton = addOutsideButton();

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            await userEvent.tab();

            expect(outsideButton).to.have.focus;
            await waitFor(
                () => expect(screen.queryByRole("menu")).not.to.exist
            );
            expect(reference).to.have.attribute("aria-expanded", "false");
            expect(reference).not.to.have.focus;
        });

        it("should close the popover when focus leaves with no related target", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        menuContent,
                    ]),
                },
            });

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.click(reference);
            expect(screen.getByRole("menu")).to.exist;

            reference.dispatchEvent(
                new FocusEvent("focusout", {
                    bubbles: true,
                    relatedTarget: null,
                })
            );

            await waitFor(
                () => expect(screen.queryByRole("menu")).not.to.exist
            );
            expect(reference).to.have.attribute("aria-expanded", "false");
        });

        it("should request close without mutating visibility when a controlled popover loses focus", async () => {
            const onCloseSpy = sinon.spy();
            const { rerender } = render(Popover, {
                props: {
                    ...defaultProps,
                    visible: true,
                    onclose: onCloseSpy,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        focusableMenuContent,
                    ]),
                },
            });
            const outsideButton = addOutsideButton();

            const reference = screen.getByRole("button", { name: "Trigger" });

            await userEvent.tab();
            expect(reference).to.have.focus;

            await userEvent.tab();
            expect(screen.getByRole("menuitem", { name: "Popover action" })).to
                .have.focus;
            expect(onCloseSpy).not.to.have.been.called;

            await userEvent.tab();
            expect(outsideButton).to.have.focus;
            expect(onCloseSpy).to.have.been.calledOnce;
            expect(screen.getByRole("menu")).to.exist;

            rerender({ visible: false });
            await tick();
            expect(screen.queryByRole("menu")).not.to.exist;
        });

        it("should not show/hide the tooltip content when the user hovers on the reference", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            expect(screen.queryByRole("dialog")).not.to.exist;

            const button = screen.getByRole("button");
            await userEvent.hover(button);
            expect(screen.queryByRole("tooltip")).not.to.exist;

            await userEvent.unhover(button);
            expect(screen.queryByRole("tooltip")).not.to.exist;
        });
    });

    describe("when in tooltip mode", () => {
        it("should add an extra s-popover__tooltip class to the popover content", async () => {
            render(Popover, {
                props: {
                    ...defaultProps,
                    autoshow: true,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            expect(screen.getByRole("tooltip")).to.have.class(
                "s-popover__tooltip"
            );
        });

        it("should not throw an error if the reference element provided is not of role button", async () => {
            let error = "";
            try {
                render(Popover, {
                    props: {
                        ...defaultProps,
                        tooltip: true,
                        children: createSvelteComponentsSnippet([
                            {
                                component: PopoverReference,
                                props: {
                                    children: createRawSnippet(() => ({
                                        render: () =>
                                            "<span>non-button-role element</span>",
                                    })),
                                },
                            },
                            defaultChildren.content,
                        ]),
                    },
                });
            } catch (e) {
                if (e instanceof Error) {
                    error = e.message;
                }
            }
            expect(error).to.be.empty;
        });

        it("should automatically apply the correct aria attributes to the elements", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const reference = screen.getByRole("button");
            await userEvent.hover(reference);
            await clock.runAllAsync();
            await tick();

            expect(reference).not.to.have.attribute("aria-controls");
            expect(reference).not.to.have.attribute("aria-expanded");
            expect(reference).to.have.attribute(
                "aria-describedby",
                "test-popover"
            );

            await userEvent.unhover(reference);
            await clock.runAllAsync();
            await tick();
            clock.restore();
        });

        it("should show/hide the tooltip content when the user hovers on the reference", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            expect(screen.queryByRole("dialog")).not.to.exist;

            const button = screen.getByRole("button");
            await userEvent.hover(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;

            await userEvent.unhover(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should show/hide the tooltip when the reference get focused via keyboard navigation", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("button")).to.have.focus;
            expect(screen.getByRole("tooltip")).to.exist;
            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should ignore mouse events on devices that do not support hover", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            const hoverSupport = stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            await userEvent.hover(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            await userEvent.click(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            tap(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;

            tap(document.body);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            tap(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;

            tap(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            button.blur();
            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            expect(button).to.have.focus;
            const tooltip = screen.getByRole("tooltip");
            expect(tooltip).to.exist;

            tooltip.dispatchEvent(new MouseEvent("mouseleave"));
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;

            button.blur();
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            await userEvent.unhover(button);
            hoverSupport.setMatches(true);
            await userEvent.hover(button);
            await clock.runAllAsync();
            await tick();
            const hoverTooltip = screen.getByRole("tooltip");
            expect(hoverTooltip).to.exist;

            hoverSupport.setMatches(false);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should use the click pointer type for immediate touch and pen toggles", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");

            pointerClick(button, "touch");
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;

            pointerClick(button, "touch");
            await clock.runAllAsync();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            pointerClick(button, "pen");
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;

            pointerClick(button, "pen");
            await clock.runAllAsync();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should toggle on touch and pen clicks dispatched after the pointerup task", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            button.dispatchEvent(
                new PointerEvent("pointerdown", {
                    bubbles: true,
                    pointerType: "touch",
                })
            );
            button.focus();
            window.dispatchEvent(
                new PointerEvent("pointerup", { pointerType: "touch" })
            );
            await clock.tickAsync(0);
            expect(screen.queryByRole("tooltip")).not.to.exist;

            button.dispatchEvent(
                new PointerEvent("click", {
                    bubbles: true,
                    pointerType: "touch",
                })
            );
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;

            button.dispatchEvent(
                new PointerEvent("pointerdown", {
                    bubbles: true,
                    pointerType: "pen",
                })
            );
            window.dispatchEvent(
                new PointerEvent("pointerup", { pointerType: "pen" })
            );
            await clock.tickAsync(0);
            button.dispatchEvent(
                new PointerEvent("click", {
                    bubbles: true,
                    pointerType: "pen",
                })
            );
            await clock.runAllAsync();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should ignore focus during a pointerdown but open on focus after pointerup", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            button.dispatchEvent(
                new PointerEvent("pointerdown", {
                    bubbles: true,
                    pointerType: "touch",
                })
            );
            button.focus();
            await clock.runAllAsync();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            window.dispatchEvent(
                new PointerEvent("pointerup", { pointerType: "touch" })
            );
            button.blur();
            button.focus();
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;
            clock.restore();
        });

        it("should recognize a delayed compatibility mouse click from a touch gesture", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });
            const button = screen.getByRole("button");
            const tapWithCompatibilityClick = async () => {
                button.dispatchEvent(
                    new PointerEvent("pointerdown", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
                button.focus();
                button.dispatchEvent(
                    new PointerEvent("pointerup", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
                await clock.tickAsync(1);
                // WebKit's emulated native touch emits this compatibility click.
                button.dispatchEvent(
                    new PointerEvent("click", {
                        bubbles: true,
                        pointerType: "mouse",
                        detail: 1,
                    })
                );
                await clock.runAllAsync();
            };

            await tapWithCompatibilityClick();
            expect(screen.getByRole("tooltip")).to.exist;
            await tapWithCompatibilityClick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should not dismiss when a mouse click targets descendants of the reference", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    autoshow: true,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        {
                            component: PopoverReference,
                            props: {
                                children: createRawSnippet(() => ({
                                    render: () =>
                                        '<button><span>Label</span><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M0 0h20v20z" /></svg></button>',
                                })),
                            },
                        },
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            const label = button.querySelector("span");
            const path = button.querySelector("path");
            expect(label).to.exist;
            expect(path).to.exist;
            expect(screen.getByRole("tooltip")).to.exist;

            label?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;

            path?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;
            clock.restore();
        });

        it("should toggle delayed touches on nested badge and SVG targets", async () => {
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        {
                            component: PopoverReference,
                            props: {
                                children: createRawSnippet(() => ({
                                    render: () =>
                                        '<button><span>Label</span><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M0 0h20v20z" /></svg></button>',
                                })),
                            },
                        },
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button", { name: "Label" });
            const tapDescendant = async (target: Element) => {
                target.dispatchEvent(
                    new PointerEvent("pointerdown", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
                target.dispatchEvent(
                    new PointerEvent("pointerup", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
                await new Promise((resolve) => setTimeout(resolve, 0));
                // Compatibility focus can happen after pointerup, before click.
                button.focus();
                target.dispatchEvent(
                    new PointerEvent("click", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
            };

            const targets = button.querySelectorAll("span, path");
            expect(targets).to.have.length(2);
            for (const target of targets) {
                await tapDescendant(target);
                await waitFor(
                    () => expect(screen.getByRole("tooltip")).to.exist
                );
                await tapDescendant(target);
                await waitFor(
                    () => expect(screen.queryByRole("tooltip")).not.to.exist
                );
                await tapDescendant(target);
                await waitFor(
                    () => expect(screen.getByRole("tooltip")).to.exist
                );
                tap(document.body);
                await waitFor(
                    () => expect(screen.queryByRole("tooltip")).not.to.exist
                );
                button.blur();
            }
        });

        it("should ignore a keyboard click after a touch without a click", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            button.dispatchEvent(
                new PointerEvent("pointerdown", {
                    bubbles: true,
                    pointerType: "touch",
                })
            );
            button.dispatchEvent(
                new PointerEvent("pointerup", {
                    pointerType: "touch",
                    bubbles: true,
                })
            );
            await clock.runAllAsync();

            button.click();
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should discard a pending touch on outside release, outside click, or cancellation", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            for (const endEvent of [
                new PointerEvent("pointerup", {
                    bubbles: true,
                    pointerType: "touch",
                }),
                new MouseEvent("click", { bubbles: true, detail: 1 }),
                new PointerEvent("pointercancel", {
                    bubbles: true,
                    pointerType: "touch",
                }),
            ]) {
                button.dispatchEvent(
                    new PointerEvent("pointerdown", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
                button.dispatchEvent(
                    new PointerEvent("pointerup", {
                        bubbles: true,
                        pointerType: "touch",
                    })
                );
                document.body.dispatchEvent(endEvent);
                button.dispatchEvent(
                    new PointerEvent("click", {
                        bubbles: true,
                        pointerType: "mouse",
                        detail: 1,
                    })
                );
                await clock.runAllAsync();
                expect(screen.queryByRole("tooltip")).not.to.exist;
            }
            clock.restore();
        });

        it("should restore keyboard focus handling after pointer cancellation", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(false);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            button.dispatchEvent(
                new PointerEvent("pointerdown", {
                    bubbles: true,
                    pointerType: "touch",
                })
            );
            window.dispatchEvent(
                new PointerEvent("pointercancel", { pointerType: "touch" })
            );
            button.click();
            await clock.runAllAsync();
            expect(screen.queryByRole("tooltip")).not.to.exist;

            button.focus();
            await clock.runAllAsync();
            expect(screen.getByRole("tooltip")).to.exist;
            button.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
            );
            await clock.runAllAsync();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should toggle on touch when the device also supports hover", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            stubHoverSupport(true);
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            tap(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;

            tap(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });

        it("should keep the tooltip content visible when the user hovers from the reference to the tooltip content", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            const button = screen.getByRole("button");
            await userEvent.hover(button);
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;

            // simulate the mouse transition from the reference to the tooltip content
            await userEvent.unhover(button);
            // user has 100ms max to transition from the reference to the tooltip content
            // here we simulate it takes them 50ms
            await clock.tickAsync(50);
            await tick();

            await userEvent.hover(screen.getByRole("tooltip"));
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("tooltip")).to.exist;
            clock.restore();
        });

        it("keeps the tooltip open while selecting text after focusing its trigger", async () => {
            const clock = sinon.useFakeTimers({
                // Drive dismissal timers while letting the browser lay out real frames.
                toFake: ["setTimeout", "clearTimeout"],
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            const { container } = render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        defaultChildren.content,
                    ]),
                },
            });

            // A focusable ancestor can receive focus as the drag begins.
            container.tabIndex = -1;
            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            const text = screen.getByText("Popover Content");
            await waitFor(async () => {
                const before = text.getBoundingClientRect().toJSON();
                await waitForFloatingPosition();
                expect(text.getBoundingClientRect().toJSON()).to.deep.equal(
                    before
                );
            });
            const lines = text.getClientRects();
            const first = lines[0];
            const last = lines[lines.length - 1];
            try {
                await sendMouse({
                    type: "move",
                    position: [
                        Math.ceil(first.left),
                        Math.round(first.top + first.height / 2),
                    ],
                });
                await sendMouse({ type: "down" });
                await clock.runAllAsync();
                await tick();
                expect(screen.getByRole("tooltip")).to.exist;

                await sendMouse({
                    type: "move",
                    position: [
                        Math.floor(last.right),
                        Math.round(last.top + last.height / 2),
                    ],
                });
                await sendMouse({ type: "up" });
                expect(window.getSelection()?.toString()).to.equal(
                    "Popover Content"
                );
            } finally {
                await resetMouse();
            }
        });

        it("keep the tooltip content visible when the user tab from the reference to a focusable element within the content", async () => {
            const clock = sinon.useFakeTimers({
                shouldAdvanceTime: true,
                shouldClearNativeTimers: true,
            });
            render(Popover, {
                props: {
                    ...defaultProps,
                    tooltip: true,
                    children: createSvelteComponentsSnippet([
                        defaultChildren.reference,
                        {
                            component: PopoverContent,
                            props: {
                                children: createRawSnippet(() => ({
                                    render: () =>
                                        '<span><input type="text" /></span>',
                                })),
                            },
                        },
                    ]),
                },
            });

            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("button")).to.have.focus;
            expect(screen.getByRole("tooltip")).to.exist;

            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            expect(screen.getByRole("textbox")).to.have.focus;
            expect(screen.getByRole("tooltip")).to.exist;

            await userEvent.tab();
            await clock.runAllAsync();
            await tick();
            expect(screen.queryByRole("tooltip")).not.to.exist;
            clock.restore();
        });
    });
});
