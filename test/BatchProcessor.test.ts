/* Copyright © 2025 Seneca Project Contributors, MIT License. */

import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

import Seneca from 'seneca'
// import SenecaMsgTest from 'seneca-msg-test'
// import { Maintain } from '@seneca/maintain'

import BatchProcessorDoc from '../src/BatchProcessorDoc'
import BatchProcessor from '../src/BatchProcessor'

import BatchMonitor from '@seneca/batch-monitor'

describe('BatchProcessor', () => {
  test('load-plugin', async () => {
    assert.notEqual(BatchProcessorDoc, undefined)
    const seneca = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity')
    .use(BatchProcessor)

    await seneca.ready()

    assert.notEqual(seneca.export('BatchProcessor'), undefined)

    await seneca.close()
  })

  test('basic', async () => {
    const seneca = makeSeneca()
    await seneca.ready()
    await seneca.close()
  })

  describe('BatchProcessor Instance Tests', () => {
    let opts = {
      b01: {
        send: {  
          mode: 'async', // wait for transition, global setting
        },
        where: {
          'aim:foo,color:red': {
            match: { // on out
              'ok:true': {
                send: [  // zero or more next messages
                  {
                    msg: {
                      aim: 'bar',
                      color: 'blue',
                      planet: 'out~planet', // dot path ref (see npm package `inks` .evaluate)
                      order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                    }   
                  },
                  {
                    mode: 'sync', // use .act, don't await
                    msg: 'aim:bar,color:green,planet:out~planet',
                    body: { // msg has precedence
                      order: 'ctx~place.order~Number'
                    }
                  }
                ]
              }
            }
          }
        }
      },
      b02: {
        send: {  
          mode: 'async', // wait for transition, global setting
        },
        where: {
          'aim:zoo1,color:blue': {
            match: { // on out
              'ok:true': {
                send: [  // zero or more next messages
                  {
                    msg: {
                      aim: 'bar',
                      color: 'blue',
                      planet: 'out~planet', // dot path ref (see npm package `inks` .evaluate)
                      order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                    }   
                  },
                  {
                    mode: 'sync', // use .act, don't await
                    msg: 'aim:bar,color:green,planet:out~planet',
                    body: { // msg has precedence
                      order: 'ctx~place.order~Number'
                    }
                  }
                ]
              }
            }
          }
        }
      }
    }
    
    test('instance defined', async () => {
      const seneca = makeSeneca(opts)

      await seneca.ready()
      
      const b01 = seneca.export('BatchProcessor/b01')
      const b02 = seneca.export('BatchProcessor/b02')
      
      const b03 = seneca.export('BatchProcessor/b03')
      const b04 = seneca.export('BatchProcessor/b04')
      
      assert.notEqual(b01, undefined)
      assert.notEqual(b02, undefined)
      
      assert.equal(b03, undefined)
      assert.equal(b04, undefined)
    })

    test("Whence found per instance", async () => {
    
      const seneca = makeSeneca(opts)

      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')
      const b02 = seneca.export('BatchProcessor/b02')


      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        out = { ok: true, planet: 'mars' }
        ctx = { place: { order: 1 } }
        
        out = await b01.process(this, ctx, out)
        
        return out
      })

      out = await seneca.post('aim:foo,color:red')
      
      await wait(111)
      
      // console.log('out: ', out, ctx.result$)
      
      
      assert.deepEqual(ctx.result$, [
        {
          ok: true,
          whence: {
            aim: 'bar',
            color: 'blue'
          }
        },
        {
          ok: true,
          whence: { 
            aim: 'bar',
            color: 'green'
          } 
        }
      ])

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)
      
      seneca.message('aim:zoo1,color:blue', async function(this: any, msg: any) {
        out = { ok: true, planet: 'mars' }
        ctx = { place: { order: 1 } }
        
        out = await b02.process(this, ctx, out)
        
        return out
      })

      out = await seneca.post('aim:zoo1,color:blue')
      
      await wait(111)
      
      // console.log('out: ', out, ctx.result$)
      
      
      assert.deepEqual(ctx.result$, [
        {
          ok: true,
          whence: {
            aim: 'bar',
            color: 'blue'
          }
        },
        {
          ok: true,
          whence: { 
            aim: 'bar',
            color: 'green'
          } 
        }
      ])

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })
    
    test("Whence NOT found per instance", async () => {
    
      const seneca = makeSeneca(opts)

      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')
      const b02 = seneca.export('BatchProcessor/b02')


      let out: any, ctx: any, err: any = undefined

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        out = { ok: true, planet: 'mars' }
        ctx = { place: { order: 1 } }
        
        try {
          out = await b02.process(this, ctx, out)
        } catch(error) {
          err = error
        }
        
        return out
      })

      out = await seneca.post('aim:foo,color:red')
      
      await wait(111)
      
      // console.log(err)
      
      // console.log('out: ', out, ctx.result$)
      // console.log('ctx::: ', ctx.result$.length)
      
      assert.notEqual(err, undefined)
      assert.equal(ctx.result$.length, 0)

      assert.equal(out.run, undefined)
      assert.equal(out.batch, undefined)
      
      err = undefined
      
      seneca.message('aim:zoo1,color:blue', async function(this: any, msg: any) {
        out = { ok: true, planet: 'mars' }
        ctx = { place: { order: 1 } }
        
        try {
          out = await b01.process(this, ctx, out)
        } catch(error) {
          err = error
        }
        
        return out
      })

      out = await seneca.post('aim:zoo1,color:blue')
      
      await wait(111)
      
      // console.log('out: ', out, ctx.result$)
      
      assert.notEqual(err, undefined)
      assert.equal(ctx.result$.length, 0)

      assert.equal(out.run, undefined)
      assert.equal(out.batch, undefined)

    })

  })

  test('quick setup', async () => {
    const seneca = makeSeneca({
      b01: {
        send: {  
          mode: 'async', // wait for transition, global setting
        },
        where: {
          'aim:foo,color:red': {
            match: { // on out
              'ok:true': {
                send: [  // zero or more next messages
                  {
                    msg: {
                      aim: 'bar',
                      color: 'blue',
                      planet: 'out~planet', // dot path ref (see npm package `inks` .evaluate)
                      order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                    }   
                  },
                  {
                    mode: 'sync', // use .act, don't await
                    msg: 'aim:bar,color:green,planet:out~planet',
                    body: { // msg has precedence
                      order: 'ctx~place.order~Number'
                    }
                  }
                ]
              }
            }
          }
        }
      }
    })
    await seneca.ready()


    const b01 = seneca.export('BatchProcessor/b01')

    let out: any, ctx: any

    seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
      out = { ok: true, planet: 'mars' }
      ctx = { place: { order: 1 } }

      let workflow = b01.preprocess(this, ctx, out)

      return { workflow, }
      // console.log(out, state, ctx)
    })

    let { workflow } = await seneca.post('aim:foo,color:red')


    out = await b01.process_workflow(workflow, ctx, out)

    await wait(111)

    // console.dir(workflow, { depth: null })
    assert.equal(JSON.stringify(workflow), JSON.stringify({
        whence: {
          aim: 'foo',
          color: 'red',
        },
        entry: {
          state: 'done',
          info: {}
        },
        send: [
          {
            msg: { aim: 'bar', color: 'blue', planet: 'mars', order: 1 },
            type: 'post'
          },
          {
            msg: { aim: 'bar', color: 'green', planet: 'mars', order: 1 },
            type: 'act'
          }
        ]
      }))
      assert.ok(workflow.run instanceof Function)
      assert.deepEqual(ctx.result$, [
        {
          ok: true,
          whence: {
            aim: 'bar',
            color: 'blue'
          }
        },
        {
          ok: true,
          whence: { 
            aim: 'bar',
            color: 'green'
          } 
        }
      ])

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

  })


  describe('Process Workflow', () => {
    let opts = {
      b01: {
        send: {
          mode: 'async', // wait for transition, global setting
        },
        where: {
          'aim:foo, color:red': {
            match: {
              '*': { // catch all if no other patterns match
                // Create BatchMonitor entry if ctx.BatchMonitorEntry$ defined 
                entry: 'fail' // entry state, entry.info={why:'batch-process-no-match'}
              },
              'ok:false': {
                entry: {
                  state: 'fail',
                  info: {
                    why: 'out~why'
                  }
                },
                send: { // if single msg, no array needed
                  // ctx has original message in msg$
                  // out~ means entire contents of out object
                  msg: 'aim:monitor,fail:msg,msg:ctx~msg$,out:out~'
                }
              },
              'ok:true': { // matches are in same Patrun set, so usual Seneca pattern rules apply
                entry: 'done', // only created after all msgs sent
                send: [ // zero or more next messages
                  {
                    msg: {
                      aim: 'bar',
                      color: 'blue',
                      planet: 'out~planet', // dot path ref
                      order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                    }
                  },
                  {
                    mode: 'sync', // use .act, don't await
                    msg: 'aim:bar,color:green,planet:out~planet',
                    body: { // msg has precedence
                      order: 'ctx~place.order~Number'
                    }
                  }
                ]
              }
            }
          }
        }
      }
    }

    test('state: "done"', async () => {
      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        // NOTE: Should match "ok: true" but is essentially ignored according to the configuration.
        out = { ok: true, planet: 'mars', ddddd: 1, dd: 2 }
        ctx = { place: { order: 1 }, BatchMonitorEntry$: bme }

        let workflow = b01.preprocess(this, ctx, out)

        return { workflow, }
        // console.log(out, ctx, state)
      })

      let { workflow } = await seneca.post('aim:foo,color:red')
      // console.dir(workflow, {depth: null})

      assert.equal(JSON.stringify(workflow), JSON.stringify({
        whence: {
          aim: 'foo',
          color: 'red',
        },
        entry: {
          state: 'done',
          info: {}
        },
        send: [
          {
            msg: { aim: 'bar', color: 'blue', planet: 'mars', order: 1 },
            type: 'post'
          },
          {
            msg: { aim: 'bar', color: 'green', planet: 'mars', order: 1 },
            type: 'act'
          }
        ]
      }))
      assert.ok(workflow.run instanceof Function)
      // NOTE: Workflow can be processed via run but "process" below is recommeded since json can't serialize functions
      // out = await workflow.run()

      out = await b01.process_workflow(workflow, ctx, out)
      // console.log('out: ', out)

      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'done')
      assert.deepEqual(ctx.result$, [
        {
          ok: true,
          whence: {
            aim: 'bar',
            color: 'blue'
          }
        },
        {
          ok: true,
          whence: { 
            aim: 'bar',
            color: 'green'
          } 
        }
      ])

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })


    test('state: "fail"', async () => {
      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        out = { ok: false, why: 'failed' }
        ctx = { msg$: 'failed', BatchMonitorEntry$: bme }

        let workflow = b01.preprocess(this, ctx, out)

        return { workflow, }
        // console.log(out, ctx, state)
      })

      let { workflow } = await seneca.post('aim:foo,color:red')
      // console.dir(workflow, {depth: null})

      assert.equal(JSON.stringify(workflow), JSON.stringify({
        whence: {
          aim: 'foo',
          color: 'red',
        },
        entry: {
          state: 'fail',
          info: {
            why: 'failed'
          }
        },
        send: [
          {
            msg: {
              aim: 'monitor',
              fail: 'msg',
              msg: 'failed',
              out: { ok: false, why: 'failed' } 
            },
            type: 'post'
          }
        ]
      }))
      assert.ok(workflow.run instanceof Function)

      out = await b01.process_workflow(workflow, ctx, out)

      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'fail')
      assert.deepEqual(ctx.result$, [
        {
          ok: false,
          whence: {
            aim: 'monitor'
          }
        }
      ])
      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })


    test('match "*"', async () => {
      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        out = { nomatch: null }
        ctx = { msg$: 'failed', BatchMonitorEntry$: bme }

        let workflow = b01.preprocess(this, ctx, out)
        out = await workflow.run()

        return { workflow, }
        // console.log(out, ctx, state)
      })

      let { workflow } = await seneca.post('aim:foo,color:red')
      // console.dir(workflow, {depth: null})

      assert.equal(JSON.stringify(workflow), JSON.stringify({
        whence: {
          aim: 'foo',
          color: 'red',
        },
        entry: {
          state: 'fail',
          info: {
            why: 'batch-process-no-match'
          }
        },
        send: []
      }))
      assert.ok(workflow.run instanceof Function)

      /// OR, INSTEAD OF run: out = await process_workflow(workflow, ctx, out)

      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'fail')
      assert.equal(ctx.result$.length, 0)

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })


  })

  describe('Process in one go', () => {
    let opts = {
      b01: {
        send: {
          mode: 'async', // wait for transition, global setting
        },
        where: {
          'aim:foo, color:red': {
            match: {
              '*': { // catch all if no other patterns match
                // Create BatchMonitor entry if ctx.BatchMonitorEntry$ defined 
                entry: 'fail' // entry state, entry.info={why:'batch-process-no-match'}
              },
              'ok:false': {
                entry: {
                  state: 'fail',
                  info: {
                    why: 'out~why'
                  }
                },
                send: { // if single msg, no array needed
                  // ctx has original message in msg$
                  // out~ means entire contents of out object
                  msg: 'aim:monitor,fail:msg,msg:ctx~msg$,out:out~'
                }
              },
              'ok:true': { // matches are in same Patrun set, so usual Seneca pattern rules apply
                entry: 'done', // only created after all msgs sent
                send: [ // zero or more next messages
                  {
                    msg: {
                      aim: 'bar',
                      color: 'blue',
                      planet: 'out~planet', // dot path ref
                      order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                    }
                  },
                  {
                    mode: 'sync', // use .act, don't await
                    msg: 'aim:bar,color:green,planet:out~planet',
                    body: { // msg has precedence
                      order: 'ctx~place.order~Number'
                    }
                  }
                ]
              }
            }
          }
        }
      }
    }

    test('state: "done"', async () => {
      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        // NOTE: Should match "ok: true" but is essentially ignored according to the configuration.
        out = { ok: true, planet: 'mars', ddddd: 1, dd: 2 }
        ctx = { place: { order: 1 }, BatchMonitorEntry$: bme }

        out = await b01.process(this, ctx, out)

        return out
        // console.log(out, ctx, state)
      })

      out = await seneca.post('aim:foo,color:red')

      // console.log('out: ', out)

      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'done')
      assert.deepEqual(ctx.result$, [
        {
          ok: true,
          whence: {
            aim: 'bar',
            color: 'blue'
          }
        },
        {
          ok: true,
          whence: { 
            aim: 'bar',
            color: 'green'
          } 
        }
      ])

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })

    test('meta.custom', async () => {

      let opts = {
        b01: {
          send: {
            mode: 'async', // wait for transition, global setting
          },
          where: {
            'aim:foo, color:red': {
              match: {
                '*': { // catch all if no other patterns match
                  // Create BatchMonitor entry if ctx.BatchMonitorEntry$ defined 
                  entry: 'fail' // entry state, entry.info={why:'batch-process-no-match'}
                },
                'ok:false': {
                  entry: {
                    state: 'fail',
                    info: {
                      why: 'out~why'
                    }
                  },
                  send: { // if single msg, no array needed
                    // ctx has original message in msg$
                    // out~ means entire contents of out object
                    msg: 'aim:monitor,fail:msg,msg:ctx~msg$,out:out~'
                  }
                },
                'ok:true': { // matches are in same Patrun set, so usual Seneca pattern rules apply
                  entry: 'done', // only created after all msgs sent
                  send: [ // zero or more next messages
                    {
                      msg: {
                        aim: 'zoo',
                        color: 'blue',
                        planet: 'out~planet', // dot path ref
                        order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                      }
                    }
                  ]
                }
              }
            }
          }
        }
      }


      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:zoo', async function(this: any, msg: any, meta: any) {   
        console.log('aim: zoo - zoo_meta: ', meta.custom)

        return {
          ok: true,
          planet: msg.planet,
          order: msg.order,
          whence: {
            aim: 'zoo',
            color: msg.color
          },
          zoo_meta: meta.custom
        }
      })

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        // NOTE: Should match "ok: true" but is essentially ignored according to the configuration.
        out = { ok: true, planet: 'mars', ddddd: 1, dd: 2 }
        ctx = { place: { order: 1 }, BatchMonitorEntry$: bme }

        out = await b01.process(this, ctx, out, { custom: { info: 10 } } )

        // let out1 = preprocess(this, ctx, out);
        // console.dir(out1, {depth: null})

        return out
        // console.log(out, ctx, state)
      })

      out = await seneca.post('aim:foo,color:red')

      // console.log('out: ', out)

      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'done')
      assert.deepEqual(ctx.result$, [
        {
          ok: true,
          planet: "mars",
          order: 1,
          whence: {
            aim: 'zoo',
            color: 'blue'
          },
          zoo_meta: {
            info: 10
          },
        }
      ])

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })

    test('state: "fail"', async () => {
      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        out = { ok: false, why: 'failed' }
        ctx = { msg$: 'failed', BatchMonitorEntry$: bme }

        out = await b01.process(this, ctx, out)

        return out
        // console.log(out, ctx, state)
      })

      out = await seneca.post('aim:foo,color:red')


      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'fail')
      assert.deepEqual(ctx.result$, [
        {
          ok: false,
          whence: {
            aim: 'monitor'
          }
        }
      ])
      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })


    test('match "*"', async () => {
      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let batch = seneca.BatchMonitor('b0', 'r0')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        let bme = await batch.entry('episode', 'ingest', 'e0', { podcast_id: 'p0' })

        out = { nomatch: null }
        ctx = { msg$: 'failed', BatchMonitorEntry$: bme }

        out = await b01.process(this, ctx, out)

        return out
        // console.log(out, ctx, state)
      })

      out = await seneca.post('aim:foo,color:red')

      await wait(111)

      let report = await batch.report('episode', { podcast_id: 'p0' })

      console.log(report.format())

      // await wait(111)

      assert.ok(report.td.line.e0)
      assert.equal(report.td.line.e0.step.ingest.state, 'fail')
      assert.equal(ctx.result$.length, 0)

      assert.notEqual(out.run, undefined)
      assert.notEqual(out.batch, undefined)

    })


  })

  describe('Msg Eval security Checks', () => {

    test('Eval Injection Check', async () => {

      let opts = {
        b01: {
          send: {
            mode: 'async', // wait for transition, global setting
          },
          where: {
            'aim:foo,color:red': {
              match: {
                '*': { // catch all if no other patterns match
                  // Create BatchMonitor entry if ctx.BatchMonitorEntry$ defined 
                  entry: 'fail' // entry state, entry.info={why:'batch-process-no-match'}
                },
                'ok:false': {
                  entry: {
                    state: 'fail',
                    info: {
                      why: 'out~why'
                    }
                  },
                  send: { // if single msg, no array needed
                    // ctx has original message in msg$
                    // out~ means entire contents of out object
                    msg: 'aim:monitor,fail:msg,msg:ctx~msg$,out:out~'
                  }
                },
                'ok:true': { // matches are in same Patrun set, so usual Seneca pattern rules apply
                  entry: 'done', // only created after all msgs sent
                  send: [ // zero or more next messages
                    {
                      msg: {
                        aim: 'bar',
                        color: 'blue',
                        planet: 'out~planet', // dot path ref
                        order: 'ctx~place.order~Number' // type check: Number, Boolean or String
                      }
                    },
                    {
                      mode: 'sync', // use .act, don't await
                      msg: 'aim:bar,color:green,planet:out~planet',
                      body: { // msg has precedence
                        order: 'ctx~place.order~Number'
                      }
                    }
                  ]
                }
              }
            }
          }
        }
      }

      const seneca = makeSeneca(opts)
      await seneca.ready()

      const b01 = seneca.export('BatchProcessor/b01')

      let out: any, ctx: any

      seneca.message('aim:foo,color:red', async function(this: any, msg: any) {
        // NOTE: This eval injection should throw an exception and terminate the test
        out = { ok: true, planet: 'eval("__nonexistent_function(1)")', ddddd: 1, dd: 2 }
        ctx = { place: { order: 1 } }

        let workflow = b01.preprocess(this, ctx, out)

        return { workflow, }
        // console.log(out, ctx, state)
      })

      let { workflow } = await seneca.post('aim:foo,color:red')

      // console.dir(workflow, {depth: null})

      // Make sure eval is treated as a "literal" string
      assert.equal(JSON.stringify(workflow), JSON.stringify({
        whence: {
          aim: 'foo',
          color: 'red',
        },
        entry: {
          state: 'done',
          info: {}
        },
        send: [
          {
            msg: { aim: 'bar', color: 'blue', planet: 'eval("__nonexistent_function(1)")', order: 1 },
            type: 'post'
          },
          {
            msg: { aim: 'bar', color: 'green', planet: 'eval("__nonexistent_function(1)")', order: 1 },
            type: 'act'
          }
        ]
      }))


    })

  })


})

async function wait(t: number = 11) {
  return new Promise((r) => setTimeout(r, t))
}


function makeSeneca(opts: any = {}): any {
  const seneca = Seneca({ legacy: false })
  .test()
  .use('@seneca/entity')
  .use('@seneca/entity-util', { when: { active: true } })
  .use(BatchProcessor, opts)
  .use(BatchMonitor, {
    kind: {
      episode: {
        field: 'episode_id',
        steps: [
          { name: 'ingest', },
          { name: 'extract', },
          { name: 'audio', },
          { name: 'transcribe', },
          { name: 'chunk', },
        ]
      }
    }
  })

  seneca.message('aim:bar', async function(this: any, msg: any, meta: any) {   
    // console.log('meta: ', meta.custom)
    return { ok: true, whence: { aim: 'bar', color: msg.color } }

  })

  seneca.message('aim:monitor', async function(this: any, msg: any) {
    return { ok: false, whence: { aim: 'monitor' } }
  })




  return seneca
}
