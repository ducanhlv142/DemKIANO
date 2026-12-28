import { MultiStaff } from './model.ts';
type Layout = boolean[];
/** The layout of a system: is_grandstaff of each staff. */
export declare const layoutOf: (row: MultiStaff) => Layout;
/** Repairs the grouping of staffs into systems towards the layout most systems share. */
export declare function repairSystems(input: MultiStaff[]): MultiStaff[];
export {};
