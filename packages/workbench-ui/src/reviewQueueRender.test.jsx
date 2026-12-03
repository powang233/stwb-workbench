import React from "react";
import {describe,expect,it,vi} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {RealReviewPage} from "./ProjectPages.jsx";
import * as ProjectContext from "./ProjectContext.jsx";
import {DialogProvider} from "./ConfirmDialog.jsx";

vi.spyOn(ProjectContext,"useProject").mockReturnValue({project:{documents:[],analysis:{packages:{}},reviewQueue:{items:[]},decisionLog:{records:[]},projectHash:"p"},setProject:vi.fn()});

describe("review queue render smoke",()=>{
  it("renders current/history scope controls without an undefined state variable",()=>{
    const html=renderToStaticMarkup(<DialogProvider><RealReviewPage/></DialogProvider>);
    expect(html).toContain("当前队列");
    expect(html).toContain("历史");
  });
});
