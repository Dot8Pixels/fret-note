export default {
  devIndicators:false,
  async rewrites(){return [{source:'/api/song',destination:'http://127.0.0.1:4100/api/song'}]}
}
