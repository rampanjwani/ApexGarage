export default {
  devIndicators:false,
  async headers(){
    // Only generated files with content hashes live in this directory.
    return [{source:'/',headers:[
      // The demo form is local even if hydration fails or scripts are disabled.
      {key:'Content-Security-Policy',value:"form-action 'none'"}
    ]},{source:'/bel-air/:asset',headers:[
      {key:'Cache-Control',value:'public, max-age=31536000, immutable'}
    ]}]
  }
}
