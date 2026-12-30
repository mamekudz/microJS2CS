#ifndef MU_NATIVE_H
#define MU_NATIVE_H
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
/* ABI 1. Synchronous, thread-local; all calls of a transaction on one OS thread. */
uint32_t mu_native_abi(void);
void mu_native_begin(void);
uint32_t mu_native_append(uint32_t unit);
uint32_t mu_native_run(void);
uint32_t mu_native_unit(uint32_t index);
#ifdef __cplusplus
}
#endif
#endif
