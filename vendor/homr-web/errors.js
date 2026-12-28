export class ReadError extends Error {
    kind;
    page;
    name = 'ReadError';
    constructor(kind, message, 
    /** The page it happened on, counting from 1 across all files, where known. */
    page, options) {
        super(message, options);
        this.kind = kind;
        this.page = page;
    }
}
