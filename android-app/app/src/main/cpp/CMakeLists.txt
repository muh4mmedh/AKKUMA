cmake_minimum_required(VERSION 3.22)
project("akkuma" LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# llama.cpp source: use -DLLAMA_CPP_DIR=/path (or env LLAMA_CPP_DIR) for an existing checkout,
# otherwise it is fetched at the pinned tag below. b12600+ is needed for the Inkling 2 arch.
set(LLAMA_CPP_TAG "b12709" CACHE STRING "llama.cpp git tag")
if(NOT LLAMA_CPP_DIR AND DEFINED ENV{LLAMA_CPP_DIR})
    set(LLAMA_CPP_DIR $ENV{LLAMA_CPP_DIR})
endif()

if(ANDROID_ABI STREQUAL "arm64-v8a")
    set(GGML_SYSTEM_ARCH "ARM")
    set(GGML_CPU_KLEIDIAI ON CACHE BOOL "" FORCE)
    set(GGML_OPENMP ON CACHE BOOL "" FORCE)
else()
    set(GGML_CPU_KLEIDIAI OFF CACHE BOOL "" FORCE)
    set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
endif()

if(LLAMA_CPP_DIR)
    add_subdirectory(${LLAMA_CPP_DIR} build-llama)
    set(LLAMA_SRC ${LLAMA_CPP_DIR})
else()
    include(FetchContent)
    FetchContent_Declare(llama_cpp
        GIT_REPOSITORY https://github.com/ggml-org/llama.cpp.git
        GIT_TAG        ${LLAMA_CPP_TAG}
        GIT_SHALLOW    TRUE)
    FetchContent_MakeAvailable(llama_cpp)
    set(LLAMA_SRC ${llama_cpp_SOURCE_DIR})
endif()

add_library(akkuma SHARED engine.cpp)
target_include_directories(akkuma PRIVATE
    ${LLAMA_SRC}/common ${LLAMA_SRC}/include ${LLAMA_SRC}/ggml/include)
target_link_libraries(akkuma llama llama-common android log)
