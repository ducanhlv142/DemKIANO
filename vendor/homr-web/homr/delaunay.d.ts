export declare class Subdiv2D {
    private vtx;
    private qedges;
    private freeQEdge;
    private freePoint;
    private recentEdge;
    private topLeft;
    private bottomRight;
    /** Subdiv2D(Rect): initDelaunay with an integer rectangle (x, y, width, height). */
    constructor([x, y, width, height]: [number, number, number, number]);
    private nextEdge;
    private rotateEdge;
    private getEdge;
    private edgeOrg;
    private edgeDst;
    private splice;
    private setEdgePoints;
    private connectEdges;
    private swapEdges;
    private isRightOf;
    private newEdge;
    private deleteEdge;
    private newPoint;
    private locate;
    insert(point: [number, number]): number;
    /** Each triangle as [ax, ay, bx, by, cx, cy], those with a corner outside the rectangle left out. */
    getTriangleList(): number[][];
}
