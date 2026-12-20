// Interactive portfolio only. All changes live in this page's memory.
const previewShop = (() => {
  const customer = {id:1, role:'customer', name:'Demo shopper', email:'shopper@example.test'}
  const admin = {id:2, role:'admin', name:'Demo admin', email:'admin@example.test'}
  const address = {name:customer.name, email:customer.email, phone:'Demo number',
    address:'Sample House, Orchard Road', city:'Solan', state:'Himachal Pradesh', pin:'173212'}
  const orders = []
  const feedback = []
  const now = () => new Date().toISOString()
  const today = () => new Date(Date.now()+19800000).toISOString().slice(0,10)
  function addOrder(items){
    const id=1001+orders.length
    orders.unshift({id, created:now(), items, details:address, note:'', plan:'', status:'Received',
      total:items.reduce((sum,item)=>sum+item.qty*item.price,0)})
    return {id}
  }
  const sample = previewData.products[0]
  addOrder([{id:sample.id,name:sample.name,size:'500 g',qty:2,price:sample.packs['500 g']}])
  function update(list,record){
    const current=list.find(item=>item.id===record.id)
    if(record.id&&!current)throw Error('Profile or product not found. Refresh the demo and try again.')
    if(current)return Object.assign(current,record)
    const item={image:'', ...record, id:Math.max(0,...list.map(p=>p.id))+1}
    list.push(item)
    return item
  }
  function api(path,data){
    switch(path){
      case 'shop':return {...structuredClone(previewData),today:today(),user:customer}
      case 'orders':
        if(!data)return orders
        return addOrder(data.items.map(line=>{
          const p=previewData.products.find(item=>item.id===line.id)
          if(!p||p.packs[line.size]!==line.price)throw Error('Review this pack in your cart and try again.')
          return {...line,name:p.name}
        }))
      case 'team':
        if(!data.name.trim()||!data.role.trim())throw Error('Enter a name and role.')
        update(previewData.team,data)
        return previewData.team.sort((a,b)=>a.section.localeCompare(b.section)||a.id-b.id)
      case 'products':
        if(!data.name.trim()||!data.description.trim()||Object.keys(data.packs).includes(''))throw Error('Check the name, description and pack size.')
        if(data.stock==='scheduled'&&data.availableOn<=today())throw Error('Choose a future restock date.')
        return update(previewData.products,data)
      case 'plan':{
        const order=orders.find(o=>o.id===data.id)
        if(!order)throw Error('Demo order not found.')
        return Object.assign(order,data)
      }
      case 'feedback':
        if(data)feedback.unshift({...data,created:now()})
        return feedback
      default:throw Error('This function requires the local Python version.')
    }
  }
  return {api,customer,admin,address}
})()
