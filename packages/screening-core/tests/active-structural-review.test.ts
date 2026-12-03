import {describe,expect,it} from "vitest";
import {buildActiveStructuralReview} from "../src/active-structural-review.js";
import {clusterStructuralObservations} from "../src/structural-clustering.js";
import type {StructuralObservation} from "../src/structural-observation.js";
function observation(index:number,documentId=`d${index%3}`,value=`角色${index}`):StructuralObservation{return {id:`o${index}`,documentId,line:index,lineStart:index*10,valueStart:index*10+5,valueEnd:index*10+5+value.length,commandToken:"#say",commandFamily:"#say",argumentMode:"POSITIONAL",slotKind:"positional",slotIndex:0,value,valueShape:"SHORT_LANGUAGE_TOKEN",delimiterBefore:" ",delimiterAfter:",",previousLineShape:"EMPTY",nextLineShape:"OPEN_QUOTE_TEXT",nextBlockShape:"SINGLE_LINE_TEXT",indentation:0};}
describe("active structural review",()=>{
 it("automatically reviews a large uniform speaker slot",()=>{const observations=Array.from({length:24},(_,i)=>observation(i));const clusters=clusterStructuralObservations(observations).clusters;const report=buildActiveStructuralReview(observations,clusters);expect(report.items[0]).toMatchObject({tier:"AUTO",role:"ENTITY",sampleCount:24,excludedObservationIds:[]});expect(report.summary.coveredObservations).toBe(24);});
 it("keeps small but consistent structures in fast confirm",()=>{const observations=Array.from({length:9},(_,i)=>observation(i));const report=buildActiveStructuralReview(observations,clusterStructuralObservations(observations).clusters);expect(report.items[0]).toMatchObject({tier:"FAST_CONFIRM",role:"ENTITY"});});
 it("does not auto-review mixed structural roles",()=>{const observations=Array.from({length:20},(_,i)=>i===19?{...observation(i,"d2","voice.ogg"),valueShape:"RESOURCE"}:observation(i));const report=buildActiveStructuralReview(observations,clusterStructuralObservations(observations).clusters);expect(report.items.some(x=>x.tier==="AUTO")).toBe(false);});
});

import {previewActiveStructuralApply} from "../src/active-structural-review.js";
describe("active structural apply planning",()=>{
 it("creates a deterministic AUTO plan for a qualified cluster",()=>{const observations=Array.from({length:24},(_,i)=>observation(i));const report=buildActiveStructuralReview(observations,clusterStructuralObservations(observations).clusters);const plan=previewActiveStructuralApply(report,report.items[0]!.clusterId);expect(plan).toMatchObject({allowed:true,tier:"AUTO",role:"ENTITY"});expect(plan.observationIds).toHaveLength(24);expect(plan.planToken).toMatch(/^active-struct-/);});
 it("blocks automatic application when manual evidence conflicts",()=>{const observations=Array.from({length:24},(_,i)=>observation(i));const report=buildActiveStructuralReview(observations,clusterStructuralObservations(observations).clusters);const clusterId=report.items[0]!.clusterId;const plan=previewActiveStructuralApply(report,clusterId,[{clusterId,role:"RESOURCE",observationId:"manual"}]);expect(plan.allowed).toBe(false);expect(plan.reason).toContain("人工");});
});

import {previewActiveStructuralFastConfirm} from "../src/active-structural-review.js";
describe("active structural fast confirm planning",()=>{
 it("requires explicit confirmation for medium-confidence structures",()=>{const observations=Array.from({length:9},(_,i)=>observation(i));const report=buildActiveStructuralReview(observations,clusterStructuralObservations(observations).clusters);const item=report.items[0]!;const plan=previewActiveStructuralFastConfirm(report,item.clusterId);expect(plan).toMatchObject({allowed:true,tier:"FAST_CONFIRM",role:"ENTITY"});expect(plan.observationIds).toHaveLength(9);});
 it("never exposes an AUTO cluster through FAST_CONFIRM",()=>{const observations=Array.from({length:24},(_,i)=>observation(i));const report=buildActiveStructuralReview(observations,clusterStructuralObservations(observations).clusters);expect(previewActiveStructuralFastConfirm(report,report.items[0]!.clusterId).allowed).toBe(false);});
});
