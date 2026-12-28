export class Encoder {
    session;
    constructor(session) {
        this.session = session;
    }
    async generate(x, dims) {
        const { output } = await this.session.run({ input: { data: x, dims, type: 'float32' } });
        return output;
    }
}
